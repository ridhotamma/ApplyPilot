import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { CertificationItem, LanguageItem } from '~/lib/types';
import { uid } from '~/lib/util';
import {
  validateCertifications,
  validateLanguages,
  type FieldErrors,
} from '~/lib/validation';
import { useFormValidation } from '~/ui/useFormValidation';
import { YearPicker } from '~/ui/DatePickerFields';
import { AddIcon, LanguageIcon, WorkspacePremiumIcon } from '~/ui/icons';
import { ItemCard } from '~/entrypoints/dashboard/sections/profile/ItemCard';
import {
  firstError,
  patchById,
  removeById,
} from '~/entrypoints/dashboard/sections/profile/profile-helpers';

type EditingCertification = { item: CertificationItem; isNew: boolean };
type EditingLanguage = { item: LanguageItem; index: number; isNew: boolean };

function validateCertificationItem(item: CertificationItem) {
  return validateCertifications([item]);
}

function validateLanguageItem(item: LanguageItem): FieldErrors {
  const errors = validateLanguages([item]);
  const result: FieldErrors = {};
  const nameError = errors['language.0.name'];
  const levelError = errors['language.0.level'];
  if (nameError) result.name = nameError;
  if (levelError) result.level = levelError;
  return result;
}

function newCertification(): CertificationItem {
  return { id: uid('cert'), name: '', issuer: '', year: '', url: '' };
}

function certificationTitle(certification: CertificationItem): string {
  return certification.name.trim() || 'Untitled certification';
}

function certificationSubtitle(certification: CertificationItem): string {
  const meta = [
    certification.issuer?.trim() ?? '',
    certification.year?.trim() ?? '',
  ].filter(Boolean);
  return meta.join(' · ') || 'Add issuer and year';
}

function languageTitle(language: LanguageItem): string {
  return language.name.trim() || 'Untitled language';
}

function languageSubtitle(language: LanguageItem): string {
  return language.level.trim() || 'Add proficiency level';
}

function CertificationDialog({
  open,
  item,
  isNew,
  onCancel,
  onSave,
}: {
  open: boolean;
  item: CertificationItem;
  isNew: boolean;
  onCancel: () => void;
  onSave: (item: CertificationItem) => void;
}) {
  const [draft, setDraft] = useState(item);
  const { visibleErrors, touch, validateAll, reset } = useFormValidation({
    values: draft,
    validate: validateCertificationItem,
  });
  useEffect(() => {
    reset();
    if (open) setDraft(item);
  }, [open, item, reset]);
  const error = (field: string) => visibleErrors[`${draft.id}.${field}`];
  const patch = (values: Partial<CertificationItem>) =>
    setDraft((current) => ({ ...current, ...values }));

  const submit = () => {
    if (!validateAll()) return;
    onSave({
      ...draft,
      name: draft.name.trim(),
      issuer: draft.issuer?.trim() ?? '',
      year: draft.year?.trim() ?? '',
      url: draft.url?.trim() ?? '',
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      maxWidth="sm"
      fullWidth
      aria-labelledby="certification-dialog-title"
    >
      <Box
        component="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
      >
        <DialogTitle id="certification-dialog-title">
          {isNew ? 'Add certification' : 'Edit certification'}
        </DialogTitle>
        <DialogContent>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              gap: 2.5,
              columnGap: 2,
              pt: 0.5,
            }}
          >
            <TextField
              label="Name"
              required
              error={Boolean(error('name'))}
              helperText={error('name')}
              value={draft.name}
              onChange={(event) => patch({ name: event.target.value })}
              onBlur={() => touch(`${draft.id}.name`)}
              placeholder="AWS Certified Solutions Architect"
            />
            <TextField
              label="Issuer"
              value={draft.issuer ?? ''}
              onChange={(event) => patch({ issuer: event.target.value })}
              placeholder="Amazon Web Services"
            />
            <YearPicker
              label="Year"
              value={draft.year ?? ''}
              onChange={(value) => patch({ year: value })}
              onBlur={() => touch(`${draft.id}.year`)}
              error={Boolean(error('year'))}
              helperText={error('year')}
            />
            <TextField
              label="URL"
              error={Boolean(error('url'))}
              helperText={error('url')}
              value={draft.url ?? ''}
              onChange={(event) => patch({ url: event.target.value })}
              onBlur={() => touch(`${draft.id}.url`)}
              placeholder="https://…"
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2.5, sm: 3 }, pb: 2.5, pt: 1 }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            size="small"
            type="submit"
            variant="contained"
            color="primary"
          >
            {isNew ? 'Add certification' : 'Save certification'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

function LanguageDialog({
  open,
  item,
  isNew,
  onCancel,
  onSave,
}: {
  open: boolean;
  item: LanguageItem;
  isNew: boolean;
  onCancel: () => void;
  onSave: (item: LanguageItem) => void;
}) {
  const [draft, setDraft] = useState(item);
  const { visibleErrors, touch, validateAll, reset } = useFormValidation({
    values: draft,
    validate: validateLanguageItem,
  });
  useEffect(() => {
    reset();
    if (open) setDraft(item);
  }, [open, item, reset]);
  const patch = (values: Partial<LanguageItem>) =>
    setDraft((current) => ({ ...current, ...values }));

  const submit = () => {
    if (!validateAll()) return;
    onSave({
      name: draft.name.trim(),
      level: draft.level.trim(),
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      maxWidth="sm"
      fullWidth
      aria-labelledby="language-dialog-title"
    >
      <Box
        component="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
      >
        <DialogTitle id="language-dialog-title">
          {isNew ? 'Add language' : 'Edit language'}
        </DialogTitle>
        <DialogContent>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              gap: 2.5,
              columnGap: 2,
              pt: 0.5,
            }}
          >
            <TextField
              label="Language"
              required
              error={Boolean(visibleErrors.name)}
              helperText={visibleErrors.name}
              value={draft.name}
              onChange={(event) => patch({ name: event.target.value })}
              onBlur={() => touch('name')}
              placeholder="Indonesian"
            />
            <TextField
              label="Level"
              required
              error={Boolean(visibleErrors.level)}
              helperText={visibleErrors.level}
              value={draft.level}
              onChange={(event) => patch({ level: event.target.value })}
              onBlur={() => touch('level')}
              placeholder="Native"
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2.5, sm: 3 }, pb: 2.5, pt: 1 }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            size="small"
            type="submit"
            variant="contained"
            color="primary"
          >
            {isNew ? 'Add language' : 'Save language'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

export function CertificationsEditor({
  certifications,
  languages,
  onCertificationsChange,
  onLanguagesChange,
}: {
  certifications: CertificationItem[];
  languages: LanguageItem[];
  onCertificationsChange: (items: CertificationItem[]) => void;
  onLanguagesChange: (items: LanguageItem[]) => void;
}) {
  const [editingCertification, setEditingCertification] =
    useState<EditingCertification | null>(null);
  const [certDialogOpen, setCertDialogOpen] = useState(false);
  const [editingLanguage, setEditingLanguage] =
    useState<EditingLanguage | null>(null);
  const [langDialogOpen, setLangDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const { errors } = useFormValidation({
    values: { certifications, languages },
    validate: ({
      certifications: nextCertifications,
      languages: nextLanguages,
    }) => ({
      ...validateCertifications(nextCertifications),
      ...validateLanguages(nextLanguages),
    }),
  });

  const openCertification = (next: EditingCertification) => {
    setEditingCertification(next);
    setCertDialogOpen(true);
  };

  const openLanguage = (next: EditingLanguage) => {
    setEditingLanguage(next);
    setLangDialogOpen(true);
  };

  const saveCertification = (next: CertificationItem) => {
    if (!editingCertification) return;
    const wasNew = editingCertification.isNew;
    onCertificationsChange(
      wasNew
        ? [...certifications, next]
        : patchById(certifications, next.id, next),
    );
    setCertDialogOpen(false);
    setFeedback(wasNew ? 'Certification added.' : 'Certification updated.');
  };

  const saveLanguage = (next: LanguageItem) => {
    if (!editingLanguage) return;
    const wasNew = editingLanguage.isNew;
    onLanguagesChange(
      wasNew
        ? [...languages, next]
        : languages.map((item, index) =>
            index === editingLanguage.index ? next : item,
          ),
    );
    setLangDialogOpen(false);
    setFeedback(wasNew ? 'Language added.' : 'Language updated.');
  };

  return (
    <>
      <Card>
        <CardHeader
          title="Certifications and languages"
          action={
            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{ justifyContent: 'flex-end', flexWrap: 'wrap', maxWidth: '100%' }}
            >
              <Button
                size="small"
                variant="contained"
                color="inherit"
                startIcon={<AddIcon />}
                onClick={() =>
                  openCertification({
                    item: newCertification(),
                    isNew: true,
                  })
                }
              >
                Add certification
              </Button>
              <Button
                size="small"
                variant="contained"
                color="inherit"
                startIcon={<AddIcon />}
                onClick={() =>
                  openLanguage({
                    item: { name: '', level: '' },
                    index: -1,
                    isNew: true,
                  })
                }
              >
                Add language
              </Button>
            </Stack>
          }
        />
        <CardContent>
          <Stack spacing={2}>
            {feedback && (
              <Alert
                severity="success"
                action={
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={() => setFeedback(null)}
                  >
                    Dismiss
                  </Button>
                }
              >
                {feedback}
              </Alert>
            )}
            {certifications.length === 0 && languages.length === 0 ? (
            <Paper
              variant="outlined"
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 1.5,
                p: 4,
                borderRadius: 2.5,
                borderColor: 'divider',
                bgcolor: '#fafafa',
                textAlign: 'center',
              }}
            >
              <Box
                component="img"
                src="/illustrations/certifications.svg"
                alt="Award ribbon illustration"
                sx={{
                  display: 'block',
                  width: 120,
                  height: 96,
                  maxWidth: '100%',
                  objectFit: 'contain',
                }}
              />
              <Typography component="h3" variant="h3" sx={{ fontSize: 18 }}>
                No certifications or languages yet
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ maxWidth: 400, fontSize: 13, lineHeight: 1.6 }}
              >
                Add certifications, courses, or spoken languages to strengthen
                your profile.
              </Typography>
            </Paper>
          ) : (
            <Stack spacing={1.25}>
              {certifications.map((certification) => {
                const title = certificationTitle(certification);
                return (
                  <ItemCard
                    key={certification.id}
                    icon={<WorkspacePremiumIcon fontSize="small" />}
                    title={title}
                    subtitle={certificationSubtitle(certification)}
                    error={firstError(errors, `${certification.id}.`)}
                    editLabel="Edit certification"
                    removeLabel="Remove certification"
                    removeTitle="Delete certification?"
                    removeBody={`Remove ${title} from your profile? This cannot be undone.`}
                    onEdit={() =>
                      openCertification({
                        item: { ...certification },
                        isNew: false,
                      })
                    }
                    onRemove={() => {
                      onCertificationsChange(
                        removeById(certifications, certification.id),
                      );
                      setFeedback('Certification deleted.');
                    }}
                  />
                );
              })}
              {languages.map((language, index) => {
                const title = languageTitle(language);
                return (
                  <ItemCard
                    key={index}
                    icon={<LanguageIcon fontSize="small" />}
                    title={title}
                    subtitle={languageSubtitle(language)}
                    error={firstError(errors, `language.${index}.`)}
                    editLabel="Edit language"
                    removeLabel="Remove language"
                    removeTitle="Delete language?"
                    removeBody={`Remove ${title} from your profile? This cannot be undone.`}
                    onEdit={() =>
                      openLanguage({
                        item: { ...language },
                        index,
                        isNew: false,
                      })
                    }
                    onRemove={() => {
                      onLanguagesChange(
                        languages.filter(
                          (_, itemIndex) => itemIndex !== index,
                        ),
                      );
                      setFeedback('Language deleted.');
                    }}
                  />
                );
              })}
            </Stack>
          )}
          </Stack>
        </CardContent>
      </Card>

      {editingCertification && (
        <CertificationDialog
          open={certDialogOpen}
          item={editingCertification.item}
          isNew={editingCertification.isNew}
          onCancel={() => setCertDialogOpen(false)}
          onSave={saveCertification}
        />
      )}

      {editingLanguage && (
        <LanguageDialog
          open={langDialogOpen}
          item={editingLanguage.item}
          isNew={editingLanguage.isNew}
          onCancel={() => setLangDialogOpen(false)}
          onSave={saveLanguage}
        />
      )}
    </>
  );
}
