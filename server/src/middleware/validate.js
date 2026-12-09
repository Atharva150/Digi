import { AppError } from '../utils/AppError.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors;
      const firstIssue = result.error.issues[0]?.message || 'Validation failed';
      return next(new AppError(firstIssue, 400, fieldErrors));
    }
    req[source] = result.data;
    return next();
  };
}
