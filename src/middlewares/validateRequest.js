export function validateRequest({ body, query, params } = {}) {
  return (req, _res, next) => {
    if (body) {
      req.body = body.parse(req.body ?? {});
    }
    if (query) {
      req.validatedQuery = query.parse(req.query ?? {});
    }
    if (params) {
      req.validatedParams = params.parse(req.params ?? {});
    }
    next();
  };
}
