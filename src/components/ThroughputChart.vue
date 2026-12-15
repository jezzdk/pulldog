<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { VisLine } from "@unovis/vue";
import Card from "@/components/ui/Card.vue";
import Switch from "@/components/ui/Switch.vue";
import { LineChart } from "@/components/ui/chart-line";
import type { ActivityEvent, StatPeriod } from "@/types";

const props = defineProps<{
  opened: ActivityEvent[];
  merged: ActivityEvent[];
  period: StatPeriod;
  hideWeekends: boolean;
  loading?: boolean;
}>();

const emit = defineEmits<{
  "update:hideWeekends": [value: boolean];
}>();

const HOUR_MS = 3_600_000;
const OPENED_COLOR = "hsl(var(--color-chart-opened))";
const MERGED_COLOR = "hsl(var(--color-purple))";

// Hourly buckets for the short periods, calendar-day buckets for the long ones.
const BUCKETS: Record<StatPeriod, { unit: "hour" | "day"; count: number }> = {
  "12h": { unit: "hour", count: 12 },
  "24h": { unit: "hour", count: 24 },
  "7d": { unit: "day", count: 7 },
  "14d": { unit: "day", count: 14 },
  "30d": { unit: "day", count: 30 },
};

const now = ref(new Date());
let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  timer = setInterval(() => {
    now.value = new Date();
  }, 60_000);
});
onUnmounted(() => {
  if (timer) {
    clearInterval(timer);
  }
});

const unit = computed(() => BUCKETS[props.period].unit);

type Bucket = { start: Date; end: Date; opened: number; merged: number };

const buckets = computed<Bucket[]>(() => {
  const { unit, count } = BUCKETS[props.period];
  // Start of the current (partial) bucket, then step backwards.
  const last = new Date(now.value);

  if (unit === "hour") {
    last.setMinutes(0, 0, 0);
  } else {
    last.setHours(0, 0, 0, 0);
  }

  const result: Bucket[] = [];

  for (let i = count - 1; i >= 0; i--) {
    const start = new Date(last);
    const end = new Date(last);

    if (unit === "hour") {
      start.setHours(start.getHours() - i);
      end.setHours(end.getHours() - i + 1);
    } else {
      // setDate keeps local midnight across DST changes.
      start.setDate(start.getDate() - i);
      end.setDate(end.getDate() - i + 1);
    }

    result.push({ start, end, opened: 0, merged: 0 });
  }

  const first = result[0]!.start.getTime();
  const indexOf = (at: number): number => {
    if (at < first) {
      return -1;
    }

    if (unit === "hour") {
      return Math.floor((at - first) / HOUR_MS);
    }

    return result.findIndex(
      (b) => at >= b.start.getTime() && at < b.end.getTime(),
    );
  };

  for (const e of props.opened) {
    const i = indexOf(e.at);

    if (i >= 0 && i < result.length) {
      result[i]!.opened++;
    }
  }

  for (const e of props.merged) {
    const i = indexOf(e.at);

    if (i >= 0 && i < result.length) {
      result[i]!.merged++;
    }
  }

  return result;
});

function isWeekend(b: Bucket): boolean {
  const day = b.start.getDay();
  return day === 0 || day === 6;
}

// Buckets actually plotted. Hidden weekend buckets are dropped (not zeroed),
// so Friday sits next to Monday and the averages cover working days only.
const visibleBuckets = computed<Bucket[]>(() =>
  props.hideWeekends
    ? buckets.value.filter((b) => !isWeekend(b))
    : buckets.value,
);

function shortLabel(b: Bucket): string {
  if (unit.value === "hour") {
    const h = b.start.getHours();
    return `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
  }

  if (visibleBuckets.value.length <= 7) {
    return b.start.toLocaleDateString(undefined, { weekday: "short" });
  }

  return b.start.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

function longLabel(b: Bucket): string {
  if (unit.value === "hour") {
    return b.start.toLocaleString(undefined, {
      weekday: "short",
      hour: "numeric",
    });
  }

  return b.start.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

// LineChart uses the index value as the crosshair tooltip title and every
// other key as a series, so keep the rows to exactly these three keys.
type Row = { when: string; Opened: number; Merged: number };

const rows = computed<Row[]>(() =>
  visibleBuckets.value.map((b) => ({
    when: longLabel(b),
    Opened: b.opened,
    Merged: b.merged,
  })),
);

const totalOpened = computed(() =>
  visibleBuckets.value.reduce((n, b) => n + b.opened, 0),
);
const totalMerged = computed(() =>
  visibleBuckets.value.reduce((n, b) => n + b.merged, 0),
);
const avgOpened = computed(() =>
  visibleBuckets.value.length
    ? totalOpened.value / visibleBuckets.value.length
    : 0,
);
const avgMerged = computed(() =>
  visibleBuckets.value.length
    ? totalMerged.value / visibleBuckets.value.length
    : 0,
);

function fmtAvg(n: number): string {
  return n >= 10 ? String(Math.round(n)) : n.toFixed(1);
}

function xFormatter(tick: number | Date): string {
  const i = Number(tick);
  const b = visibleBuckets.value[i];
  return Number.isInteger(i) && b ? shortLabel(b) : "";
}

function yFormatter(tick: number | Date): string {
  return Number.isInteger(Number(tick)) ? String(tick) : "";
}

// Re-mount the chart when the bucket layout changes so the shadcn legend
// (which snapshots its items on mount) and axes start fresh.
const chartKey = computed(
  () => `${props.period}-${visibleBuckets.value.length}`,
);
</script>

<template>
  <Card class="px-3 pt-2 pb-1">
    <div
      class="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] text-muted-foreground"
    >
      <span>
        <span class="font-semibold text-foreground">{{ totalOpened }}</span>
        opened ·
        <span class="font-semibold text-foreground">{{ totalMerged }}</span>
        merged
      </span>
      <span class="flex items-center gap-1.5">
        <svg width="16" height="2" aria-hidden="true">
          <line
            x1="0"
            y1="1"
            x2="16"
            y2="1"
            stroke="currentColor"
            stroke-width="2"
            stroke-dasharray="3 3"
          />
        </svg>
        avg per {{ unit }}: {{ fmtAvg(avgOpened) }} opened ·
        {{ fmtAvg(avgMerged) }} merged
      </span>
      <span v-if="loading" role="status">Loading activity…</span>
      <label
        class="ml-auto flex cursor-pointer items-center gap-1.5 select-none"
        title="Include Saturdays and Sundays in the chart, totals and averages"
      >
        <Switch
          size="sm"
          :model-value="!hideWeekends"
          @update:model-value="emit('update:hideWeekends', !$event)"
        />
        Weekends
      </label>
    </div>

    <div
      v-if="visibleBuckets.length === 0"
      class="flex h-[150px] items-center justify-center font-mono text-[11px] text-muted-foreground"
    >
      This period is all weekend. Turn on Weekends to see it.
    </div>
    <LineChart
      v-else
      :key="chartKey"
      class="h-[150px]"
      :data="rows"
      index="when"
      :categories="['Opened', 'Merged']"
      :colors="[OPENED_COLOR, MERGED_COLOR]"
      :x-formatter="xFormatter"
      :y-formatter="yFormatter"
    >
      <!-- Averages across the timeframe -->
      <VisLine
        :x="(_: Row, i: number) => i"
        :y="() => avgOpened"
        :color="OPENED_COLOR"
        :line-width="1.5"
        :line-dash-array="[4, 4]"
      />
      <VisLine
        :x="(_: Row, i: number) => i"
        :y="() => avgMerged"
        :color="MERGED_COLOR"
        :line-width="1.5"
        :line-dash-array="[4, 4]"
      />
    </LineChart>

    <!-- Screen-reader table -->
    <table class="sr-only">
      <caption>
        PRs opened vs merged per
        {{
          unit
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col">Period</th>
          <th scope="col">Opened</th>
          <th scope="col">Merged</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows" :key="r.when">
          <th scope="row">{{ r.when }}</th>
          <td>{{ r.Opened }}</td>
          <td>{{ r.Merged }}</td>
        </tr>
      </tbody>
    </table>
  </Card>
</template>
