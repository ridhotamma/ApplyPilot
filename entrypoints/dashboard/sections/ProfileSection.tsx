import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  Button,
  Card,
  Field,
  FileButton,
  IconButton,
  Input,
  Spinner,
  Textarea,
} from '../../../src/ui/components';
import {
  AddIcon,
  DeleteIcon,
  UploadFileIcon,
} from '../../../src/ui/icons';
import type {
  CertificationItem,
  EducationItem,
  ExperienceItem,
  LanguageItem,
  Profile,
  ProjectItem,
} from '../../../src/lib/types';
import { uid } from '../../../src/lib/util';

function linesToList(value: string): string[] {
  return value.split('\n').map((line) => line.trim());
}

function listToLines(values: string[]): string {
  return values.join('\n');
}

function commaToList(value: string): string[] {
  return value.split(',').map((item) => item.trim());
}

export function ProfileSection({
  draft,
  completeness,
  saving,
  importing,
  dirty,
  onChange,
  onSave,
  onImportPdf,
  onLoadSample,
}: {
  draft: Profile;
  completeness: { pct: number; missing: string[] };
  saving: boolean;
  importing: boolean;
  dirty: boolean;
  onChange: (next: Profile) => void;
  onSave: () => void;
  onImportPdf: (file: File) => void;
  onLoadSample: () => void;
}) {
  const patch = (values: Partial<Profile>) => onChange({ ...draft, ...values });
  const patchExperience = (id: string, values: Partial<ExperienceItem>) =>
    patch({
      experience: draft.experience.map((item) =>
        item.id === id ? { ...item, ...values } : item,
      ),
    });
  const patchEducation = (id: string, values: Partial<EducationItem>) =>
    patch({
      education: draft.education.map((item) =>
        item.id === id ? { ...item, ...values } : item,
      ),
    });
  const patchProject = (id: string, values: Partial<ProjectItem>) =>
    patch({
      projects: draft.projects.map((item) =>
        item.id === id ? { ...item, ...values } : item,
      ),
    });
  const patchCertification = (
    id: string,
    values: Partial<CertificationItem>,
  ) =>
    patch({
      certifications: draft.certifications.map((item) =>
        item.id === id ? { ...item, ...values } : item,
      ),
    });
  const patchLanguage = (index: number, values: Partial<LanguageItem>) =>
    patch({
      languages: draft.languages.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...values } : item,
      ),
    });

  const isEmpty = !draft.fullName && draft.experience.length === 0;

  return (
    <div className="stack">
      <Card
        title="Import CV"
        subtitle="PDF, parsed locally and structured by your model."
        actions={
          <FileButton
            accept="application/pdf"
            onFile={onImportPdf}
            variant="ghost"
            startIcon={<UploadFileIcon />}
            disabled={importing}
          >
            {importing ? 'Parsing…' : 'Choose PDF'}
          </FileButton>
        }
      >
        <div className="split">
          <Typography variant="body2" color="text.secondary">
            Text is extracted in your browser. Review every field before saving.
          </Typography>
          {importing && <Spinner label="Reading PDF…" />}
        </div>
        {isEmpty && (
          <div className="row mt-3">
            <Button variant="ghost" size="sm" onClick={onLoadSample}>
              Load example profile
            </Button>
            <Typography variant="caption" color="text.secondary">
              Clearly fictional data for trying the flow. Replace it before applying.
            </Typography>
          </div>
        )}
      </Card>

      <Card
        title="Profile details"
        subtitle="Only facts from this page can appear in a tailored document."
        actions={
          <Button
            size="sm"
            variant="primary"
            onClick={onSave}
            disabled={saving || importing}
          >
            {saving ? 'Saving…' : 'Save'}
          </Button>
        }
      >
        <div className="stack">
          <div>
            <div className="row-between">
              <Typography
                variant="caption"
                sx={{ fontWeight: 700, color: 'text.secondary' }}
              >
                Profile completeness
              </Typography>
              <Typography variant="caption" sx={{ fontWeight: 700 }}>
                {completeness.pct}%
              </Typography>
            </div>
            <div className="progress">
              <div
                className="progress-fill"
                style={{ width: `${completeness.pct}%` }}
              />
            </div>
            {completeness.missing.length > 0 && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mt: 1 }}
              >
                Missing: {completeness.missing.join(' · ')}
              </Typography>
            )}
          </div>

          <div className="grid-2">
            <Field label="Full name">
              <Input
                value={draft.fullName}
                onChange={(event) => patch({ fullName: event.target.value })}
                placeholder="Ridho Pratama"
              />
            </Field>
            <Field label="Headline">
              <Input
                value={draft.headline}
                onChange={(event) => patch({ headline: event.target.value })}
                placeholder="Senior Backend Engineer"
              />
            </Field>
            <Field label="Email">
              <Input
                type="email"
                value={draft.email}
                onChange={(event) => patch({ email: event.target.value })}
                placeholder="you@example.com"
              />
            </Field>
            <Field label="Phone">
              <Input
                value={draft.phone}
                onChange={(event) => patch({ phone: event.target.value })}
                placeholder="+62 812 …"
              />
            </Field>
            <Field label="Location">
              <Input
                value={draft.location}
                onChange={(event) => patch({ location: event.target.value })}
                placeholder="Jakarta, Indonesia"
              />
            </Field>
            <Field label="LinkedIn">
              <Input
                value={draft.links.linkedin ?? ''}
                onChange={(event) =>
                  patch({ links: { ...draft.links, linkedin: event.target.value } })
                }
                placeholder="https://linkedin.com/in/…"
              />
            </Field>
            <Field label="GitHub">
              <Input
                value={draft.links.github ?? ''}
                onChange={(event) =>
                  patch({ links: { ...draft.links, github: event.target.value } })
                }
                placeholder="https://github.com/…"
              />
            </Field>
            <Field label="Portfolio">
              <Input
                value={draft.links.portfolio ?? ''}
                onChange={(event) =>
                  patch({
                    links: { ...draft.links, portfolio: event.target.value },
                  })
                }
                placeholder="https://…"
              />
            </Field>
          </div>

          <Field
            label="Professional summary"
            hint="3–5 sentences. Rephrased per job, never invented."
          >
            <Textarea
              rows={5}
              value={draft.summary}
              onChange={(event) => patch({ summary: event.target.value })}
              placeholder="What you build, the scale you work at, and what you are looking for."
            />
          </Field>

          <Field
            label="Skills"
            hint="Comma separated. Never added to a CV unless listed here."
          >
            <Textarea
              rows={3}
              value={draft.skills.join(', ')}
              onChange={(event) =>
                patch({ skills: commaToList(event.target.value) })
              }
              placeholder="Go, TypeScript, PostgreSQL, Kafka, Kubernetes…"
            />
          </Field>

          <div className="row">
            <Button
              variant="primary"
              onClick={onSave}
              disabled={saving || importing}
            >
              {saving ? 'Saving…' : 'Save'}
            </Button>
            <Typography variant="caption" color="text.secondary">
              {dirty ? 'Unsaved changes' : 'Saved locally'}
            </Typography>
          </div>
        </div>
      </Card>

      <Card
        title="Experience"
        subtitle="The raw material. Tailoring may rephrase, never invent."
        actions={
          <Button
            size="sm"
            startIcon={<AddIcon />}
            onClick={() =>
              patch({
                experience: [
                  ...draft.experience,
                  {
                    id: uid('exp'),
                    company: '',
                    title: '',
                    start: '',
                    end: 'present',
                    location: '',
                    bullets: [],
                    tech: [],
                  },
                ],
              })
            }
          >
            Add role
          </Button>
        }
      >
        {draft.experience.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            No experience yet. Add your most recent role first. You can paste
            bullets straight from your current CV.
          </Typography>
        )}
        <div className="stack">
          {draft.experience.map((experience, index) => (
            <Paper
              variant="outlined"
              sx={{
                p: 2.5,
                borderRadius: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 2.5,
              }}
              key={experience.id}
            >
              <div className="row-between">
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Role {index + 1}
                </Typography>
                <IconButton
                  label="Remove role"
                  onClick={() =>
                    patch({
                      experience: draft.experience.filter(
                        (item) => item.id !== experience.id,
                      ),
                    })
                  }
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </div>
              <div className="grid-2">
                <Field label="Company">
                  <Input
                    value={experience.company}
                    onChange={(event) =>
                      patchExperience(experience.id, {
                        company: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Job title">
                  <Input
                    value={experience.title}
                    onChange={(event) =>
                      patchExperience(experience.id, {
                        title: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Start (YYYY-MM)">
                  <Input
                    value={experience.start}
                    onChange={(event) =>
                      patchExperience(experience.id, {
                        start: event.target.value,
                      })
                    }
                    placeholder="2022-03"
                  />
                </Field>
                <Field label="End (YYYY-MM or present)">
                  <Input
                    value={experience.end}
                    onChange={(event) =>
                      patchExperience(experience.id, {
                        end: event.target.value,
                      })
                    }
                    placeholder="present"
                  />
                </Field>
              </div>
              <Field label="Location">
                <Input
                  value={experience.location ?? ''}
                  onChange={(event) =>
                    patchExperience(experience.id, {
                      location: event.target.value,
                    })
                  }
                  placeholder="Jakarta, Indonesia"
                />
              </Field>
              <Field label="Bullets (one per line)">
                <Textarea
                  rows={5}
                  value={listToLines(experience.bullets)}
                  onChange={(event) =>
                    patchExperience(experience.id, {
                      bullets: linesToList(event.target.value),
                    })
                  }
                  placeholder={
                    'Led the redesign of checkout, reducing p95 latency by 38%.\nDesigned an idempotency layer that eliminated duplicate captures.'
                  }
                />
              </Field>
              <Field label="Tech (comma separated)">
                <Input
                  value={experience.tech.join(', ')}
                  onChange={(event) =>
                    patchExperience(experience.id, {
                      tech: commaToList(event.target.value),
                    })
                  }
                />
              </Field>
            </Paper>
          ))}
        </div>
      </Card>

      <Card
        title="Education"
        actions={
          <Button
            size="sm"
            startIcon={<AddIcon />}
            onClick={() =>
              patch({
                education: [
                  ...draft.education,
                  {
                    id: uid('edu'),
                    school: '',
                    degree: '',
                    field: '',
                    start: '',
                    end: '',
                    notes: '',
                  },
                ],
              })
            }
          >
            Add education
          </Button>
        }
      >
        <div className="stack">
          {draft.education.map((education) => (
            <Paper
              variant="outlined"
              sx={{
                p: 2.5,
                borderRadius: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 2.5,
              }}
              key={education.id}
            >
              <div className="row-between">
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Education
                </Typography>
                <IconButton
                  label="Remove education"
                  onClick={() =>
                    patch({
                      education: draft.education.filter(
                        (item) => item.id !== education.id,
                      ),
                    })
                  }
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </div>
              <div className="grid-2">
                <Field label="School">
                  <Input
                    value={education.school}
                    onChange={(event) =>
                      patchEducation(education.id, {
                        school: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Degree">
                  <Input
                    value={education.degree}
                    onChange={(event) =>
                      patchEducation(education.id, {
                        degree: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Field">
                  <Input
                    value={education.field ?? ''}
                    onChange={(event) =>
                      patchEducation(education.id, {
                        field: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Notes">
                  <Input
                    value={education.notes ?? ''}
                    onChange={(event) =>
                      patchEducation(education.id, {
                        notes: event.target.value,
                      })
                    }
                    placeholder="GPA 3.6/4.0"
                  />
                </Field>
                <Field label="Start">
                  <Input
                    value={education.start ?? ''}
                    onChange={(event) =>
                      patchEducation(education.id, {
                        start: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="End">
                  <Input
                    value={education.end ?? ''}
                    onChange={(event) =>
                      patchEducation(education.id, {
                        end: event.target.value,
                      })
                    }
                  />
                </Field>
              </div>
            </Paper>
          ))}
          {draft.education.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              No education entries yet.
            </Typography>
          )}
        </div>
      </Card>

      <Card
        title="Projects"
        actions={
          <Button
            size="sm"
            startIcon={<AddIcon />}
            onClick={() =>
              patch({
                projects: [
                  ...draft.projects,
                  {
                    id: uid('proj'),
                    name: '',
                    description: '',
                    bullets: [],
                    link: '',
                    tech: [],
                  },
                ],
              })
            }
          >
            Add project
          </Button>
        }
      >
        <div className="stack">
          {draft.projects.map((project) => (
            <Paper
              variant="outlined"
              sx={{
                p: 2.5,
                borderRadius: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 2.5,
              }}
              key={project.id}
            >
              <div className="row-between">
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Project
                </Typography>
                <IconButton
                  label="Remove project"
                  onClick={() =>
                    patch({
                      projects: draft.projects.filter(
                        (item) => item.id !== project.id,
                      ),
                    })
                  }
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </div>
              <div className="grid-2">
                <Field label="Name">
                  <Input
                    value={project.name}
                    onChange={(event) =>
                      patchProject(project.id, { name: event.target.value })
                    }
                  />
                </Field>
                <Field label="Link">
                  <Input
                    value={project.link ?? ''}
                    onChange={(event) =>
                      patchProject(project.id, { link: event.target.value })
                    }
                  />
                </Field>
              </div>
              <Field label="Description">
                <Textarea
                  rows={2}
                  value={project.description}
                  onChange={(event) =>
                    patchProject(project.id, {
                      description: event.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Bullets (one per line)">
                <Textarea
                  rows={3}
                  value={listToLines(project.bullets)}
                  onChange={(event) =>
                    patchProject(project.id, {
                      bullets: linesToList(event.target.value),
                    })
                  }
                />
              </Field>
              <Field label="Tech (comma separated)">
                <Input
                  value={project.tech.join(', ')}
                  onChange={(event) =>
                    patchProject(project.id, {
                      tech: commaToList(event.target.value),
                    })
                  }
                />
              </Field>
            </Paper>
          ))}
          {draft.projects.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              No projects yet. Optional but useful.
            </Typography>
          )}
        </div>
      </Card>

      <Card
        title="Certifications and languages"
        actions={
          <Button
            size="sm"
            startIcon={<AddIcon />}
            onClick={() =>
              patch({
                certifications: [
                  ...draft.certifications,
                  { id: uid('cert'), name: '', issuer: '', year: '', url: '' },
                ],
              })
            }
          >
            Add certification
          </Button>
        }
      >
        <div className="stack">
          {draft.certifications.map((certification) => (
            <Paper
              variant="outlined"
              sx={{
                p: 2.5,
                borderRadius: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 2.5,
              }}
              key={certification.id}
            >
              <div className="row-between">
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Certification
                </Typography>
                <IconButton
                  label="Remove certification"
                  onClick={() =>
                    patch({
                      certifications: draft.certifications.filter(
                        (item) => item.id !== certification.id,
                      ),
                    })
                  }
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </div>
              <div className="grid-2">
                <Field label="Name">
                  <Input
                    value={certification.name}
                    onChange={(event) =>
                      patchCertification(certification.id, {
                        name: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Issuer">
                  <Input
                    value={certification.issuer ?? ''}
                    onChange={(event) =>
                      patchCertification(certification.id, {
                        issuer: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Year">
                  <Input
                    value={certification.year ?? ''}
                    onChange={(event) =>
                      patchCertification(certification.id, {
                        year: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="URL">
                  <Input
                    value={certification.url ?? ''}
                    onChange={(event) =>
                      patchCertification(certification.id, {
                        url: event.target.value,
                      })
                    }
                  />
                </Field>
              </div>
            </Paper>
          ))}

          {draft.languages.map((language, index) => (
            <Paper
              variant="outlined"
              key={index}
              sx={{
                p: 2.5,
                borderRadius: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 2.5,
              }}
            >
              <div className="row-between">
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Language {index + 1}
                </Typography>
                <IconButton
                  label="Remove language"
                  onClick={() =>
                    patch({
                      languages: draft.languages.filter(
                        (_, itemIndex) => itemIndex !== index,
                      ),
                    })
                  }
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </div>
              <div className="grid-2">
                <Field label="Language">
                  <Input
                    value={language.name}
                    onChange={(event) =>
                      patchLanguage(index, { name: event.target.value })
                    }
                    placeholder="Indonesian"
                  />
                </Field>
                <Field label="Level">
                  <Input
                    value={language.level}
                    onChange={(event) =>
                      patchLanguage(index, { level: event.target.value })
                    }
                    placeholder="Native"
                  />
                </Field>
              </div>
            </Paper>
          ))}
          <div className="row">
            <Button
              size="sm"
              startIcon={<AddIcon />}
              variant="ghost"
              onClick={() =>
                patch({
                  languages: [...draft.languages, { name: '', level: '' }],
                })
              }
            >
              Add language
            </Button>
          </div>
        </div>
      </Card>

      <div className="row">
        <Button variant="primary" onClick={onSave} disabled={saving || importing}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <Typography variant="caption" color="text.secondary">
          {dirty ? 'Unsaved changes' : 'All changes saved locally'}
        </Typography>
      </div>
    </div>
  );
}
