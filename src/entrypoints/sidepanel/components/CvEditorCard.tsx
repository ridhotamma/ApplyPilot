import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { CvDocument, Profile } from '~/lib/types';
import {
  Alert,
  Button,
  Card,
  Chip,
  Disclosure,
  Field,
  IconButton,
  Input,
  Textarea,
} from '~/ui/components';
import {
  DownloadIcon,
  EditIcon,
  OpenInNewIcon,
  VisibilityIcon,
} from '~/ui/icons';
import { CvPreview } from '~/ui/previews';

export function CvEditorCard({
  profile,
  cv,
  previewMode,
  dirty,
  onTogglePreview,
  onOpenPdf,
  onDownload,
  onPatch,
  onUpdateBullet,
  onSave,
}: {
  profile: Profile;
  cv: CvDocument;
  previewMode: boolean;
  dirty: boolean;
  onTogglePreview: () => void;
  onOpenPdf: () => void;
  onDownload: () => void;
  onPatch: (patch: Partial<CvDocument>) => void;
  onUpdateBullet: (experienceId: string, index: number, value: string) => void;
  onSave: () => void;
}) {
  return (
    <Card
      title="CV / Resume"
      subtitle={cv.language === 'id' ? 'Bahasa Indonesia' : 'English'}
      actions={
        <>
          <IconButton
            label={previewMode ? 'Edit' : 'Preview'}
            onClick={onTogglePreview}
          >
            {previewMode ? (
              <EditIcon fontSize="small" />
            ) : (
              <VisibilityIcon fontSize="small" />
            )}
          </IconButton>
          <IconButton label="Open PDF" onClick={onOpenPdf}>
            <OpenInNewIcon fontSize="small" />
          </IconButton>
        </>
      }
    >
      {cv.warnings.length > 0 && (
        <Alert tone="warn" title="Review notes">
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {cv.warnings.map((warning) => (
              <Typography key={warning} component="li" variant="caption">
                {warning}
              </Typography>
            ))}
          </Box>
        </Alert>
      )}

      {previewMode ? (
        <div className="preview-box">
          <CvPreview profile={profile} version={cv} />
        </div>
      ) : (
        <div className="stack">
          <Field label="Headline">
            <Input
              value={cv.headline}
              onChange={(event) => onPatch({ headline: event.target.value })}
            />
          </Field>
          <Field label="Summary">
            <Textarea
              rows={5}
              className="auto-grow"
              value={cv.summary}
              onChange={(event) => onPatch({ summary: event.target.value })}
            />
          </Field>

          <Box sx={{ pt: 2.5, borderTop: 1, borderColor: 'divider' }}>
            <Typography
              variant="overline"
              sx={{ fontWeight: 700, color: 'text.secondary', lineHeight: 1.5 }}
            >
              Skills
            </Typography>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1 }}>
              {cv.skills.map((skill) => (
                <Chip key={skill}>{skill}</Chip>
              ))}
            </Stack>
            {cv.gaps.length > 0 && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mt: 1.5, lineHeight: 1.55 }}
              >
                Gaps from the JD: {cv.gaps.join(', ')}
              </Typography>
            )}
          </Box>

          {profile.experience.map((experience) => {
            const tailored = cv.experience.find((item) => item.id === experience.id);
            if (!tailored) return null;
            return (
              <Box
                key={experience.id}
                sx={{ pt: 2.5, borderTop: 1, borderColor: 'divider' }}
              >
                <Typography
                  variant="overline"
                  sx={{ fontWeight: 700, color: 'text.secondary', lineHeight: 1.5 }}
                >
                  {experience.title} · {experience.company}
                </Typography>
                <Stack spacing={1.25} sx={{ mt: 1 }}>
                  {tailored.bullets.map((bullet, index) => (
                    <Stack
                      key={index}
                      direction="row"
                      spacing={1}
                      sx={{ alignItems: 'flex-start' }}
                    >
                      <Typography sx={{ color: 'text.disabled', lineHeight: 2.5 }}>
                        •
                      </Typography>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Textarea
                          className="auto-grow"
                          value={bullet}
                          onChange={(event) =>
                            onUpdateBullet(experience.id, index, event.target.value)
                          }
                        />
                      </Box>
                    </Stack>
                  ))}
                </Stack>
                <Disclosure title="Original bullets">
                  <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                    {experience.bullets.map((bullet, index) => (
                      <Typography
                        key={index}
                        component="li"
                        variant="caption"
                        color="text.secondary"
                      >
                        {bullet}
                      </Typography>
                    ))}
                  </Box>
                </Disclosure>
              </Box>
            );
          })}

          {dirty && (
            <Button variant="primary" onClick={onSave}>
              Save edits
            </Button>
          )}
          <Button
            variant="secondary"
            startIcon={<DownloadIcon />}
            onClick={onDownload}
          >
            Download CV PDF
          </Button>
        </div>
      )}
    </Card>
  );
}
