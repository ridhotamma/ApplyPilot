import { evaluateAtsText, type AtsAssessment } from '~/lib/ats';
import { buildCvPdf } from '~/lib/pdf';
import { extractPdfTextFromData } from '~/lib/pdf-import';
import type { CvDocument, Job, Profile } from '~/lib/types';

export async function evaluateCvAts(
  profile: Profile,
  cv: CvDocument,
  job: Job,
): Promise<AtsAssessment> {
  const pdf = buildCvPdf(profile, cv, job);
  let text: string;
  try {
    text = await extractPdfTextFromData(
      new Uint8Array(await pdf.blob.arrayBuffer()),
    );
  } catch (caught) {
    const detail =
      caught instanceof Error && caught.message ? ` ${caught.message}` : '';
    throw new Error(
      `Could not read the generated CV PDF for the ATS check.${detail}`,
    );
  }
  return evaluateAtsText(text, job, { language: cv.language });
}
