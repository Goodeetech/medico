import { Suspense } from "react";
import { HomeSkeleton, HomeView } from "@/components/views/home-view";
import { greetingFor } from "@/lib/utils";
import { getCurrentUser } from "@/server/auth";
import { currentPostings, nextExam, postingProgress, setupChecklist } from "@/server/learning/setup-status";
import { getLearnerStats, listLessonsWithProgress } from "@/server/repos/learning";
import { getOrCreateProfile, listExams, listPostingsForUser } from "@/server/repos/profile";

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  const user = await getCurrentUser();
  const [profile, postings, exams, stats, lessons] = await Promise.all([
    getOrCreateProfile(user.id),
    listPostingsForUser(user.id),
    listExams(user.id, { upcomingOnly: true }),
    getLearnerStats(user.id),
    listLessonsWithProgress(user.id),
  ]);
  const now = new Date();
  const exam = nextExam(exams, now);

  return (
    <HomeView
      dateLabel={now.toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: profile.timezone,
      })}
      greeting={greetingFor(now, profile.timezone)}
      firstName={profile.displayName?.split(" ")[0]}
      dailyGoalMinutes={profile.dailyGoalMinutes}
      learner={{
        streak: stats.streak,
        totalXp: stats.totalXp,
        levelName: stats.level.name,
        levelProgress: stats.level.progress,
        dueCount: stats.dueCount,
        todayDone: stats.todayDone,
      }}
      lessons={lessons}
      steps={setupChecklist({ displayName: profile.displayName, postings, exams })}
      current={currentPostings(postings).map((p) => ({
        postingName: p.postingName,
        subjectName: p.subjectName,
        progress: postingProgress(p, now),
      }))}
      exam={
        exam
          ? {
              title: exam.title,
              subjectName: exam.subjectName,
              daysLeft: exam.daysLeft,
              dateLabel: new Date(`${exam.examDate}T00:00:00`).toLocaleDateString("en-GB", {
                weekday: "short",
                day: "numeric",
                month: "long",
              }),
            }
          : null
      }
    />
  );
}
