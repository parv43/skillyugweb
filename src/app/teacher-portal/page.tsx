import type { Metadata } from "next";
import TeacherPortalClient from "@/components/teacher/TeacherPortalClient";
import { createMetadata, noIndexRobots } from "@/lib/seo";

export const metadata: Metadata = {
  ...createMetadata({
    title: "Teacher Portal | Skillyug",
    description: "Dedicated teacher reporting workspace for Skillyug cohorts.",
    path: "/teacher-portal",
    robots: noIndexRobots,
  }),
};

export default function TeacherPortalPage() {
  return <TeacherPortalClient />;
}
