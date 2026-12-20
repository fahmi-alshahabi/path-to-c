# Test fixtures

- `mhclg-rdsap-*-sample.json`: synthetic sample certificates from the government's
  [epb-data-warehouse](https://github.com/communitiesuk/epb-data-warehouse/tree/main/spec/fixtures/json_samples)
  repository. Copyright (c) 2021 Ministry of Housing, Communities & Local Government, MIT licence.
  Their values are test data, not real homes, and are not always internally consistent.
- `terrace-d58.json`: hand-written, realistic certificate in the API's `{ "data": ... }` envelope,
  used for end-to-end planner tests. The address and numbers are fictitious.
