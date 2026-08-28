# Security Policy

## Reporting

Do not open a public issue containing a vulnerability, credential, real host
inventory, domain name, address, or collected evidence. Report security issues
privately to the repository owner through GitHub's private vulnerability
reporting feature when available.

Include the affected version, entry point, impact, reproduction conditions,
and whether the report uses synthetic or real host data. Never attach secrets
or production evidence.

## Supported surface

Security fixes target the latest released Phase 1 version. The supported
runtime is the Docker Compose deployment documented in `README.md`; exposing
the browser service beyond loopback is unsupported.
