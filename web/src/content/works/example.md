---
title: Case study template
banner: /works/example/banner.webp
year: 2026
role: Mobile engineer
tags: [Case study, React Native]
link: https://example.com
---

> **Template, not shown on the site.** Copy this file to `src/content/works/<slug>.md` and give the
> matching item in `src/data/works.ts` the same `slug` (and remove `soon: true`). This file's slug is
> `example`, which no item uses.

## Context

Where this happened and why it mattered (anonymise employer details: no internal code, revenue or private correspondence).

## Problem

What broke or what was blocking release.

## What I tried

The approaches that didn’t work, and why.

## Solution

What shipped. Diagrams, screenshots or short snippets help:

<div class="wk-shots"><img src="/works/example/1.webp" alt="" /><img src="/works/example/2.webp" alt="" /></div>

## Result

The outcome, with a number (approval time, crash rate, install conversion, build time…).

## Lessons

What you’d do again, and what you’d do differently. 600–1,200 words in total.

---

Frontmatter fields (all optional): `title`, `banner` (wide image; gradient placeholder if missing), `year`, `role`, `tags` (`[a, b]`), `link` (renders the “Visit” button). Media goes in `public/works/<slug>/` and is referenced as `/works/<slug>/…`.
