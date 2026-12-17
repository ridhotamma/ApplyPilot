import { z } from 'zod';

const linkSchema = z
  .object({
    linkedin: z.string().optional().default(''),
    github: z.string().optional().default(''),
    portfolio: z.string().optional().default(''),
  })
  .default({ linkedin: '', github: '', portfolio: '' });

const languageSchema = z.object({
  name: z.string().default(''),
  level: z.string().default(''),
});

const experienceSchema = z.object({
  company: z.string().default(''),
  title: z.string().default(''),
  start: z.string().default(''),
  end: z.string().default(''),
  location: z.string().optional().default(''),
  bullets: z.array(z.string()).default([]),
  tech: z.array(z.string()).default([]),
});

const educationSchema = z.object({
  school: z.string().default(''),
  degree: z.string().default(''),
  field: z.string().optional().default(''),
  start: z.string().optional().default(''),
  end: z.string().optional().default(''),
  notes: z.string().optional().default(''),
});

const projectSchema = z.object({
  name: z.string().default(''),
  description: z.string().default(''),
  bullets: z.array(z.string()).default([]),
  link: z.string().optional().default(''),
  tech: z.array(z.string()).default([]),
});

const certificationSchema = z.object({
  name: z.string().default(''),
  issuer: z.string().optional().default(''),
  year: z.string().optional().default(''),
  url: z.string().optional().default(''),
});

export const ParsedCvSchema = z.object({
  fullName: z.string().default(''),
  headline: z.string().default(''),
  email: z.string().default(''),
  phone: z.string().default(''),
  location: z.string().default(''),
  links: linkSchema,
  summary: z.string().default(''),
  skills: z.array(z.string()).default([]),
  languages: z.array(languageSchema).default([]),
  experience: z.array(experienceSchema).default([]),
  education: z.array(educationSchema).default([]),
  projects: z.array(projectSchema).default([]),
  certifications: z.array(certificationSchema).default([]),
  warnings: z.array(z.string()).default([]),
});

export type ParsedCvSchemaType = z.infer<typeof ParsedCvSchema>;

export const CvSchema = z.object({
  language: z.enum(['en', 'id']),
  headline: z.string().min(2).max(140),
  summary: z.string().min(20).max(1600),
  experience: z
    .array(
      z.object({
        id: z.string().min(1),
        bullets: z.array(z.string()).max(8).default([]),
      }),
    )
    .max(20)
    .default([]),
  skills: z.array(z.string()).max(40).default([]),
  matchedKeywords: z.array(z.string()).max(40).default([]),
  gaps: z.array(z.string()).max(20).default([]),
});

export type CvSchemaType = z.infer<typeof CvSchema>;

export const GeneratedCoverLetterSchema = z.object({
  language: z.enum(['en', 'id']),
  greeting: z.string().min(1),
  paragraphs: z.array(z.string().min(1)).min(2).max(6),
  closing: z.string().min(1),
});

export type GeneratedCoverLetterSchemaType = z.infer<
  typeof GeneratedCoverLetterSchema
>;
