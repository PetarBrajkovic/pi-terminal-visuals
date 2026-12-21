# Reporting a security issue

Please report suspected vulnerabilities privately. In the GitHub repository, open **Security → Advisories → Report a vulnerability**. If that option is unavailable, open a public issue asking the maintainer to enable private reporting. Leave out technical details and attachments until you have a private channel.

In the private report, include:

- The Terminal Visuals and Pi versions, operating system and terminal.
- What happened, what you expected and who might be affected.
- Minimal steps to reproduce with synthetic data, if safe to share.

Do not send API keys, tokens, private conversations or unredacted screenshots. For ordinary layout bugs or feature requests, use a public issue with a small, non-sensitive example.

## While investigating

If an image is involved, use `/pixels off` before reopening the conversation. This disables inline PNG rendering, not the whole extension. To disable the extension itself, use `pi config` and restart Pi.
