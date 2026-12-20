/** Scheduled jobs: reminders, follow-ups, review requests.
 *  Actions from the agent become jobs; due jobs produce outbound messages. */

export interface Job {
  id: string;
  kind: "reminder" | "followup" | "review_request";
  patientName: string;
  treatment: string;
  slot: string;
  runAt: string;
  done: boolean;
}

export class JobQueue {
  jobs: Job[] = [];

  schedule(kind: Job["kind"], patientName: string, treatment: string, slot: string, runAt: Date): Job {
    const job: Job = {
      id: `job-${this.jobs.length + 1}-${runAt.getTime()}`,
      kind,
      patientName,
      treatment,
      slot,
      runAt: runAt.toISOString(),
      done: false,
    };
    this.jobs.push(job);
    return job;
  }

  /** Turn agent actions into scheduled jobs with sensible default timings. */
  scheduleFromActions(actions: string[], patientName: string, treatment: string, slot: string, now = new Date()): Job[] {
    const created: Job[] = [];
    for (const action of actions) {
      if (action === "schedule_reminder") {
        created.push(this.schedule("reminder", patientName, treatment, slot, new Date(now.getTime() + 20 * 3600_000)));
      } else if (action === "schedule_review_request") {
        created.push(this.schedule("review_request", patientName, treatment, slot, new Date(now.getTime() + 30 * 3600_000)));
      } else if (action === "schedule_followup") {
        created.push(this.schedule("followup", patientName, treatment, slot, new Date(now.getTime() + 24 * 3600_000)));
      }
    }
    return created;
  }

  dueJobs(now = new Date()): Job[] {
    return this.jobs.filter((j) => !j.done && new Date(j.runAt) <= now);
  }

  messageFor(job: Job, clinicName: string, reviewUrl: string): string {
    if (job.kind === "reminder") {
      return `Hi ${job.patientName}, reminder: your ${job.treatment} appointment at ${clinicName} is ${job.slot}. Reply RESCHEDULE if you need a change.`;
    }
    if (job.kind === "review_request") {
      return `Hi ${job.patientName}, thanks for visiting ${clinicName}. If you were happy with your care, a Google review helps other patients find us: ${reviewUrl}`;
    }
    return `Hi ${job.patientName}, just checking in from ${clinicName}. Would you like us to book your ${job.treatment} visit? Reply with a time that suits you.`;
  }

  runDue(clinicName: string, reviewUrl: string, now = new Date()): Array<{ job: Job; message: string }> {
    const out: Array<{ job: Job; message: string }> = [];
    for (const job of this.dueJobs(now)) {
      job.done = true;
      out.push({ job, message: this.messageFor(job, clinicName, reviewUrl) });
    }
    return out;
  }
}
