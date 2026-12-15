import { ref } from "vue";
import type { TimelineView } from "@/types";

export interface TimelineSettings {
  enabled: boolean;
  startTime: string;
  endTime: string;
}

const VIEW_KEY = "pulldog-timeline-view";
const HIDE_WEEKENDS_KEY = "pulldog-throughput-hide-weekends";

export function useTimelineSettings() {
  const settings = ref<TimelineSettings>({
    enabled: localStorage.getItem("pulldog-timeline-open") !== "false",
    startTime: localStorage.getItem("pulldog-timeline-start") ?? "06:00",
    endTime: localStorage.getItem("pulldog-timeline-end") ?? "18:00",
  });

  // Which visualisation the timeline slot shows: the per-day avatar
  // timeline, or opened-vs-merged throughput over the stat period.
  const view = ref<TimelineView>(
    localStorage.getItem(VIEW_KEY) === "throughput" ? "throughput" : "day",
  );

  // Throughput chart: drop Saturday/Sunday buckets so quiet weekends don't
  // drag the averages down.
  const hideWeekends = ref(localStorage.getItem(HIDE_WEEKENDS_KEY) === "true");

  function save(value: TimelineSettings): void {
    settings.value = { ...value };
    localStorage.setItem("pulldog-timeline-open", String(value.enabled));
    localStorage.setItem("pulldog-timeline-start", value.startTime);
    localStorage.setItem("pulldog-timeline-end", value.endTime);
  }

  function setView(value: TimelineView): void {
    view.value = value;
    localStorage.setItem(VIEW_KEY, value);
  }

  function setHideWeekends(value: boolean): void {
    hideWeekends.value = value;
    localStorage.setItem(HIDE_WEEKENDS_KEY, String(value));
  }

  return { settings, save, view, setView, hideWeekends, setHideWeekends };
}
