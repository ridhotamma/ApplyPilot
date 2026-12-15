import type { CertificationItem, LanguageItem } from '~/lib/types';
import { uid } from '~/lib/util';
import { Button, Card, EmptyState, Field, Input } from '~/ui/components';
import { AddIcon } from '~/ui/icons';
import { ItemCard } from '~/entrypoints/dashboard/sections/profile/ItemCard';
import { patchById, removeById } from '~/entrypoints/dashboard/sections/profile/profile-helpers';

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
  const patchCertification = (id: string, values: Partial<CertificationItem>) =>
    onCertificationsChange(patchById(certifications, id, values));

  const patchLanguage = (index: number, values: Partial<LanguageItem>) =>
    onLanguagesChange(
      languages.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...values } : item,
      ),
    );

  const addCertification = () =>
    onCertificationsChange([
      ...certifications,
      { id: uid('cert'), name: '', issuer: '', year: '', url: '' },
    ]);

  return (
    <Card
      title="Certifications and languages"
      actions={
        <Button size="sm" startIcon={<AddIcon />} onClick={addCertification}>
          Add certification
        </Button>
      }
    >
      <div className="stack">
        {certifications.map((certification) => (
          <ItemCard
            key={certification.id}
            title="Certification"
            removeLabel="Remove certification"
            onRemove={() =>
              onCertificationsChange(removeById(certifications, certification.id))
            }
          >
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
          </ItemCard>
        ))}

        {languages.map((language, index) => (
          <ItemCard
            key={index}
            title={`Language ${index + 1}`}
            removeLabel="Remove language"
            onRemove={() =>
              onLanguagesChange(
                languages.filter((_, itemIndex) => itemIndex !== index),
              )
            }
          >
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
          </ItemCard>
        ))}
        {certifications.length === 0 && languages.length === 0 && (
          <EmptyState
            compact
            title="No certifications or languages yet"
            body="Add certifications, courses, or spoken languages to strengthen your profile."
            illustrationSrc="/illustrations/certifications.svg"
            illustrationAlt="Award ribbon illustration"
          />
        )}
        <div className="row">
          <Button
            size="sm"
            startIcon={<AddIcon />}
            variant="ghost"
            onClick={() =>
              onLanguagesChange([...languages, { name: '', level: '' }])
            }
          >
            Add language
          </Button>
        </div>
      </div>
    </Card>
  );
}
