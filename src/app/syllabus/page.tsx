import { EXAM_LIST } from "@/lib/syllabus";
import SyllabusClient from "@/components/SyllabusClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Official Syllabus & Exam Pattern",
  description:
    "Verified RRB Technician Grade III (CEN 02/2025) and RRB NTPC Undergraduate (CEN 07/2025) CBT pattern, marking scheme, qualifying marks and complete chapter-wise syllabus with sources.",
};

export default async function SyllabusPage({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string }>;
}) {
  const { exam } = await searchParams;
  const valid = EXAM_LIST.some((e) => e.code === exam);
  return <SyllabusClient initialExam={valid ? exam! : ""} />;
}
