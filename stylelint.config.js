export default {
  extends: "stylelint-config-standard",
  rules: {
    "comment-pattern": ["^$", { message: "Pas de commentaire : un nom doit suffire." }],
    "selector-class-pattern": "^[a-z]{2,}(-[a-z0-9]+)*(--[a-z]+)?$",
    "no-descending-specificity": null,
    "rule-empty-line-before": null,
    "property-no-vendor-prefix": null,
    "import-notation": null,
  },
};
