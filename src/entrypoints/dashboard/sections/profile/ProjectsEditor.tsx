import type { ProjectItem } from '~/lib/types';
import { uid } from '~/lib/util';
import { Button, Card, EmptyState, Field, Input, Textarea } from '~/ui/components';
import { AddIcon } from '~/ui/icons';
import { ItemCard } from '~/entrypoints/dashboard/sections/profile/ItemCard';
import {
  commaToList,
  linesToList,
  listToLines,
  patchById,
  removeById,
} from '~/entrypoints/dashboard/sections/profile/profile-helpers';

export function ProjectsEditor({
  items,
  onChange,
}: {
  items: ProjectItem[];
  onChange: (items: ProjectItem[]) => void;
}) {
  const patchItem = (id: string, values: Partial<ProjectItem>) =>
    onChange(patchById(items, id, values));

  const addProject = () =>
    onChange([
      ...items,
      {
        id: uid('proj'),
        name: '',
        description: '',
        bullets: [],
        link: '',
        tech: [],
      },
    ]);

  return (
    <Card
      title="Projects"
      actions={
        <Button size="sm" startIcon={<AddIcon />} onClick={addProject}>
          Add project
        </Button>
      }
    >
      <div className="stack">
        {items.map((project) => (
          <ItemCard
            key={project.id}
            title="Project"
            removeLabel="Remove project"
            onRemove={() => onChange(removeById(items, project.id))}
          >
            <div className="grid-2">
              <Field label="Name">
                <Input
                  value={project.name}
                  onChange={(event) =>
                    patchItem(project.id, { name: event.target.value })
                  }
                />
              </Field>
              <Field label="Link">
                <Input
                  value={project.link ?? ''}
                  onChange={(event) =>
                    patchItem(project.id, { link: event.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Description">
              <Textarea
                rows={2}
                value={project.description}
                onChange={(event) =>
                  patchItem(project.id, { description: event.target.value })
                }
              />
            </Field>
            <Field label="Bullets (one per line)">
              <Textarea
                rows={3}
                value={listToLines(project.bullets)}
                onChange={(event) =>
                  patchItem(project.id, {
                    bullets: linesToList(event.target.value),
                  })
                }
              />
            </Field>
            <Field label="Tech (comma separated)">
              <Input
                value={project.tech.join(', ')}
                onChange={(event) =>
                  patchItem(project.id, {
                    tech: commaToList(event.target.value),
                  })
                }
              />
            </Field>
          </ItemCard>
        ))}
        {items.length === 0 && (
          <EmptyState
            compact
            title="No projects yet"
            body="Optional but useful: add side projects, open-source work, or portfolio pieces."
            illustrationSrc="/illustrations/projects.svg"
            illustrationAlt="Folder illustration"
          />
        )}
      </div>
    </Card>
  );
}
