// src/types.ts — shared domain types

export type ReviewStatus =
  | "open"
  | "approved"
  | "draft"
  | "changes"
  | "merged"
  | "closed";
export type SlaStatus = "ok" | "warning" | "breach";
export type Theme = "light" | "dark" | "system";
export type StatPeriod = "12h" | "24h" | "7d" | "14d" | "30d";

export type TimelineView = "day" | "throughput";

/** A single opened or merged PR event, used to bucket throughput over time. */
export interface ActivityEvent {
  at: number;
  author: string;
}

export interface GithubUser {
  login: string;
  avatar_url: string;
}

export interface GithubLabel {
  name: string;
  color: string;
}

export interface PullRequest {
  id: number;
  number: number;
  title: string;
  url: string;
  draft: boolean;
  createdAt: Date;
  author: GithubUser;
  assignees: GithubUser[];
  requestedReviewers: GithubUser[];
  reviewers: GithubUser[];
  labels: GithubLabel[];
  reviewStatus: ReviewStatus;
  commentCount: number;
  repo: string;
  mergedAt?: Date;
  closedAt?: Date;
  reviewedAt?: Date;
  _flashClass: string;
  _slaRowCss: string;
}

export interface Toast {
  id: number;
  type: "new" | "merged" | "closed";
  icon: string;
  title: string;
  sub: string;
  out: boolean;
}

export interface FilteredGroup {
  repo: string;
  prs: PullRequest[];
  error: string | null;
}
