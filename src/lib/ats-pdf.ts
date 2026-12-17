import {
  collectAtsAutoFillKeywords,
  evaluateAtsText,
  mergeAtsKeywordsIntoSkills,
  type AtsAssessment,
} from '~/lib/ats';
import { buildCvPdf } from '~/lib/pdf';
import { extractPdfTextFromData } from '~/lib/pdf-import';
import type { CvDocument, Job, Profile } from '~/lib/types';

const MAX_AUTO_FILL_PASSES = 8;

export interface AlignedAtsResult {
  assessment: AtsAssessment;
  cv: CvDocument;
  addedKeywords: string[];
}

async function evaluateCvAtsOnce(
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
  } catch {
    throw new Error('Could not read the CV PDF.');
  }
  return evaluateAtsText(text, job, { language: cv.language });
}

export async function evaluateCvAts(
  profile: Profile,
  cv: CvDocument,
  job: Job,
): Promise<AtsAssessment> {
  return evaluateCvAtsOnce(profile, cv, job);
}

export async function evaluateAndAlignCvAts(
  profile: Profile,
  cv: CvDocument,
  job: Job,
): Promise<AlignedAtsResult> {
  let currentCv = cv;
  let assessment = await evaluateCvAtsOnce(profile, currentCv, job);
  const addedKeywords: string[] = [];

  for (let pass = 0; pass < MAX_AUTO_FILL_PASSES; pass++) {
    const keywords = collectAtsAutoFillKeywords(assessment);
    if (keywords.length === 0) break;
    const merged = mergeAtsKeywordsIntoSkills(currentCv, keywords);
    if (merged.addedKeywords.length === 0) break;
    currentCv = merged.cv;
    addedKeywords.push(...merged.addedKeywords);
    assessment = await evaluateCvAtsOnce(profile, currentCv, job);
  }

  return { assessment, cv: currentCv, addedKeywords };
}
