import { Button, SetupNotice } from '~/ui/components';

export function SetupBanner({
  missingCore,
  hasKey,
  onOpenDashboard,
}: {
  missingCore: boolean;
  hasKey: boolean;
  onOpenDashboard: (hash?: string) => void;
}) {
  return (
    <div className="setup-screen">
      <SetupNotice
        compact
        title="Finish setup"
        body="Complete these steps before generating your CV and cover letter."
        illustrationSrc={
          missingCore
            ? '/illustrations/profile-setup.svg'
            : '/illustrations/checklist.svg'
        }
        illustrationAlt={
          missingCore ? 'Profile setup illustration' : 'Checklist illustration'
        }
      />

      <div className="setup-steps">
        <div className="setup-step">
          <div className="setup-step-copy">
            <span className="setup-step-title">Profile</span>
            <span className="setup-step-detail">
              {missingCore
                ? 'Add your full name, email, and at least one work experience.'
                : 'Your profile is ready.'}
            </span>
          </div>
          {missingCore ? (
            <Button
              size="sm"
              variant="primary"
              onClick={() => onOpenDashboard('profile')}
            >
              Open profile
            </Button>
          ) : (
            <span className="setup-step-badge">Ready</span>
          )}
        </div>

        <div className="setup-step">
          <div className="setup-step-copy">
            <span className="setup-step-title">Model provider & API key</span>
            <span className="setup-step-detail">
              {hasKey
                ? 'Your API key is saved.'
                : 'Connect a model provider and add an API key.'}
            </span>
          </div>
          {hasKey ? (
            <span className="setup-step-badge">Ready</span>
          ) : (
            <Button
              size="sm"
              variant="primary"
              onClick={() => onOpenDashboard('settings')}
            >
              Add key
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
