# Security Policy

## Supported Versions

Only the latest state of the `master` branch is actively supported with security updates.

## Reporting a Vulnerability

If you discover a security vulnerability in CommerceCast, please do not open a public GitHub issue.

Instead, report it privately via GitHub Security Advisories or by contacting the repository maintainer directly. Please include:

- A clear description of the vulnerability and potential impact
- Steps to reproduce the issue
- Any relevant configuration or environment details

We will acknowledge receipt promptly and work to address confirmed issues as quickly as possible.

## Security Practices

- Never commit `.env`, `.env.local`, service-account keys, or API secrets to the repository.
- Firestore access is governed by strict user-ownership rules in `firestore.rules`.
- Authentication is handled via Firebase Authentication.
