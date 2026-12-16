import { useState } from 'react';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { CvDocument, Profile } from '~/lib/types';
import { validateCvFields } from '~/lib/validation';
import {
  DownloadIcon,
  EditIcon,
  ExpandMoreIcon,
  OpenInNewIcon,
  VisibilityIcon,
} from '~/ui/icons';
import { useFormValidation } from '~/ui/useFormValidation';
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
  const { visibleErrors, touch, validateAll } = useFormValidation({
    values: cv,
    validate: validateCvFields,
  });
  const warningKey = cv.warnings.join('|');
  const [dismissedWarningKey, setDismissedWarningKey] = useState<string | null>(
    null,
  );

  const handleSave = () => {
    if (!validateAll()) return;
    onSave();
  };

  return (
    <Card>
      <CardHeader
        title="CV / Resume"
        subheader={cv.language === 'id' ? 'Bahasa Indonesia' : 'English'}
        action={
          <Stack direction="row" spacing={1}>
            <Tooltip title={previewMode ? 'Edit' : 'Preview'}>
              <IconButton
                aria-label={previewMode ? 'Edit' : 'Preview'}
                size="small"
                onClick={onTogglePreview}
              >
                {previewMode ? (
                  <EditIcon fontSize="small" />
                ) : (
                  <VisibilityIcon fontSize="small" />
                )}
              </IconButton>
            </Tooltip>
            <Tooltip title="Open PDF">
              <IconButton
                aria-label="Open PDF"
                size="small"
                onClick={onOpenPdf}
              >
                <OpenInNewIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
        }
      />
      <CardContent>
        <Stack spacing={2.5}>
          {cv.warnings.length > 0 && dismissedWarningKey !== warningKey && (
            <Alert
              severity="warning"
              action={
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  onClick={() => setDismissedWarningKey(warningKey)}
                >
                  Dismiss
                </Button>
              }
            >
              <AlertTitle>Review notes</AlertTitle>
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
            <Box
              sx={{
                maxHeight: 460,
                overflow: 'auto',
                p: 2,
                borderRadius: 1.5,
                bgcolor: '#f5f5f7',
              }}
            >
              <CvPreview profile={profile} version={cv} />
            </Box>
          ) : (
            <Stack spacing={2.5}>
              <TextField
                label="Headline"
                required
                error={Boolean(visibleErrors.headline)}
                helperText={visibleErrors.headline}
                value={cv.headline}
                onChange={(event) =>
                  onPatch({ headline: event.target.value })
                }
                onBlur={() => touch('headline')}
              />
              <TextField
                label="Summary"
                required
                error={Boolean(visibleErrors.summary)}
                helperText={visibleErrors.summary}
                multiline
                minRows={5}
                value={cv.summary}
                onChange={(event) => onPatch({ summary: event.target.value })}
                onBlur={() => touch('summary')}
              />

              <Box sx={{ pt: 2.5, borderTop: 1, borderColor: 'divider' }}>
                <Typography
                  variant="overline"
                  sx={{
                    fontWeight: 700,
                    color: 'text.secondary',
                    lineHeight: 1.5,
                  }}
                >
                  Skills
                </Typography>
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ flexWrap: 'wrap', mt: 1 }}
                >
                  {cv.skills.map((skill) => (
                    <Chip key={skill} label={skill} size="small" />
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
                const tailored = cv.experience.find(
                  (item) => item.id === experience.id,
                );
                if (!tailored) return null;
                return (
                  <Box
                    key={experience.id}
                    sx={{ pt: 2.5, borderTop: 1, borderColor: 'divider' }}
                  >
                    <Typography
                      variant="overline"
                      sx={{
                        fontWeight: 700,
                        color: 'text.secondary',
                        lineHeight: 1.5,
                      }}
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
                          <Typography
                            sx={{ color: 'text.disabled', lineHeight: 2.5 }}
                          >
                            •
                          </Typography>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <TextField
                              multiline
                              minRows={1}
                              value={bullet}
                              onChange={(event) =>
                                onUpdateBullet(
                                  experience.id,
                                  index,
                                  event.target.value,
                                )
                              }
                              sx={{
                                '& textarea': { minHeight: 52, fontSize: 13 },
                              }}
                            />
                          </Box>
                        </Stack>
                      ))}
                    </Stack>
                    <Accordion
                      disableGutters
                      elevation={0}
                      sx={{
                        backgroundColor: 'transparent',
                        '&:before': { display: 'none' },
                      }}
                    >
                      <AccordionSummary
                        expandIcon={<ExpandMoreIcon fontSize="small" />}
                        sx={{
                          px: 0,
                          minHeight: 32,
                          '& .MuiAccordionSummary-content': { my: 0.5 },
                        }}
                      >
                        <Typography
                          variant="caption"
                          sx={{ fontWeight: 700, color: 'text.secondary' }}
                        >
                          Original bullets
                        </Typography>
                      </AccordionSummary>
                      <AccordionDetails sx={{ px: 0, pt: 0 }}>
                        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                          {experience.bullets.map((original, index) => (
                            <Typography
                              key={index}
                              component="li"
                              variant="caption"
                              color="text.secondary"
                            >
                              {original}
                            </Typography>
                          ))}
                        </Box>
                      </AccordionDetails>
                    </Accordion>
                  </Box>
                );
              })}

              {dirty && (
                <Button
                  variant="contained"
                  color="primary"
                  onClick={handleSave}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  Save edits
                </Button>
              )}
              <Button
                variant="outlined"
                color="primary"
                startIcon={<DownloadIcon />}
                onClick={onDownload}
                sx={{ alignSelf: 'flex-start' }}
              >
                Download CV PDF
              </Button>
            </Stack>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
