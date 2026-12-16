import { useCallback, useMemo, useState } from 'react';
import type { FieldErrors } from '~/lib/validation';

export function useFormValidation<T>({
  values,
  validate,
  showAll = false,
}: {
  values: T;
  validate: (values: T) => FieldErrors;
  showAll?: boolean;
}) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);

  const errors = useMemo(() => validate(values), [validate, values]);

  const visibleErrors = useMemo(() => {
    const next: FieldErrors = {};
    for (const [field, message] of Object.entries(errors)) {
      if (!message) continue;
      if (showAll || submitted || touched[field]) next[field] = message;
    }
    return next;
  }, [errors, showAll, submitted, touched]);

  const touch = useCallback((field: string) => {
    setTouched((current) =>
      current[field] ? current : { ...current, [field]: true },
    );
  }, []);

  const blur = useCallback(
    (field: string) => () => touch(field),
    [touch],
  );

  const validateAll = useCallback(() => {
    const next = validate(values);
    setSubmitted(true);
    return Object.keys(next).length === 0;
  }, [validate, values]);

  const reset = useCallback(() => {
    setTouched({});
    setSubmitted(false);
  }, []);

  return {
    errors,
    visibleErrors,
    hasErrors: Object.keys(errors).length > 0,
    touch,
    blur,
    validateAll,
    reset,
    submitted,
  };
}
