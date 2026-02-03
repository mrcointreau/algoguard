# Contributing to algoguard

Thank you for your interest in contributing to algoguard! This document provides guidelines and instructions for contributing.

## Code of Conduct

Please be respectful and constructive in all interactions. We are committed to providing a welcoming and inclusive environment for everyone.

## Getting Started

### Prerequisites

- Node.js >= 20
- pnpm

### Setup

1. Fork the repository
2. Clone your fork:
   ```bash
   git clone https://github.com/YOUR_USERNAME/algoguard.git
   cd algoguard
   ```
3. Install dependencies:
   ```bash
   pnpm install
   ```
4. Create a branch for your changes:
   ```bash
   git checkout -b feature/your-feature-name
   ```

## Development Workflow

### Running Locally

```bash
pnpm build
```

### Running Tests

```bash
pnpm test
```

### Linting

```bash
pnpm lint
```

## Making Changes

### Commit Messages

Use clear, descriptive commit messages following this format:

```
type(scope): brief description

Longer description if needed
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

### Pull Request Process

1. Ensure all tests pass
2. Update documentation if needed
3. Fill out the pull request template
4. Request review from maintainers
5. Address any feedback

## Reporting Issues

### Bug Reports

When reporting bugs, please include:

- A clear, descriptive title
- Steps to reproduce the issue
- Expected vs actual behavior
- Environment details (OS, version, etc.)
- Screenshots or logs if applicable

### Feature Requests

For feature requests, please include:

- A clear description of the feature
- The problem it solves
- Any alternative solutions considered

## Questions?

If you have questions, feel free to open an issue or reach out to the maintainers.

---

Thank you for contributing!
