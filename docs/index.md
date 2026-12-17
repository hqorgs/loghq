---
title: LogHQ Documentation
description: Learn how to send, search, correlate, retain, and operate structured application logs.
layout: home
hero:
  name: LogHQ
  text: Follow a request through your logs
  tagline: Send structured logs, filter by service or severity, and trace a request across your application.
  image: /overview.svg
  actions:
    - theme: brand
      text: Send your first log
      link: /getting-started
    - theme: alt
      text: Ingest API
      link: /reference/ingest
---

<details class="docs-menu">
  <summary>Browse documentation</summary>
  <a href="/getting-started">Quick start</a>
  <a href="/send/sdks">SDKs</a>
  <a href="/reference/ingest">Ingest API</a>
  <a href="https://loghq.org/dashboard">Dashboard</a>
</details>

## Explore the log stream

<!-- Icons from Hugeicons via Iconify (MIT) -->
<div class="guides">
  <a href="/send/sdks">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="m16 7l3.066 2.643C20.356 10.754 21 11.31 21 12s-.645 1.246-1.934 2.357L16 17M8 7L4.934 9.643C3.644 10.754 3 11.31 3 12s.645 1.246 1.934 2.357L8 17"/></svg>
    <strong>Install an SDK</strong>
    <span>Set up batching and retries in Stacks, PHP or Laravel.</span>
  </a>
  <a href="/send/http">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 17s6-4.419 6-6s-6-6-6-6m8 14h8"/></svg>
    <strong>Send logs over HTTP</strong>
    <span>Post a log entry and check how many lines were stored.</span>
  </a>
  <a href="/use/search-filters">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="m17 17l4 4m-2-10a8 8 0 1 0-16 0a8 8 0 0 0 16 0"/></svg>
    <strong>Search the stream</strong>
    <span>Narrow an incident down by message, level or channel.</span>
  </a>
  <a href="/use/correlation">
    <svg aria-hidden="true" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M7 19h6c2.828 0 4.243 0 5.121-.879C19 17.243 19 15.828 19 13v-3m0 0c.7 0 2.009 1.994 2.5 2.5M19 10c-.7 0-2.009 1.994-2.5 2.5M5 7v10"/><circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/></g></svg>
    <strong>Trace a request</strong>
    <span>Connect entries across services with request and trace IDs.</span>
  </a>
  <a href="/operate/retention-archive">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5" d="M13 2h-2C7.229 2 5.343 2 4.172 3.172S3 6.229 3 10v4c0 3.771 0 5.657 1.172 6.828S7.229 22 11 22h2c3.771 0 5.657 0 6.828-1.172S21 17.771 21 14v-4c0-3.771 0-5.657-1.172-6.828S16.771 2 13 2Zm8 10H3m12-5H9m6 10H9"/></svg>
    <strong>Plan retention</strong>
    <span>Choose how long to keep recent logs and archived data.</span>
  </a>
  <a href="/operate/self-hosting">
    <svg aria-hidden="true" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><path d="M1.992 8c0-1.886 0-2.829.586-3.414C3.164 4 4.107 4 5.992 4h12c1.886 0 2.829 0 3.414.586c.586.585.586 1.528.586 3.414s0 2.828-.586 3.414c-.585.586-1.528.586-3.414.586h-12c-1.885 0-2.828 0-3.414-.586S1.992 9.886 1.992 8m0 8c0-1.886 0-2.829.586-3.414C3.164 12 4.107 12 5.992 12h12c1.886 0 2.829 0 3.414.586c.586.586.586 1.528.586 3.414s0 2.828-.586 3.414c-.585.586-1.528.586-3.414.586h-12c-1.885 0-2.828 0-3.414-.586S1.992 17.886 1.992 16" clip-rule="evenodd"/><path d="M6.117 8h-.125m.25 0a.25.25 0 1 1-.5 0a.25.25 0 0 1 .5 0m-.125 8h-.125m.25 0a.25.25 0 1 1-.5 0a.25.25 0 0 1 .5 0m3.875-8h-.125m.25 0a.25.25 0 1 1-.5 0a.25.25 0 0 1 .5 0m-.125 8h-.125m.25 0a.25.25 0 1 1-.5 0a.25.25 0 0 1 .5 0"/></g></svg>
    <strong>Host LogHQ yourself</strong>
    <span>Configure storage and run the service on your own infrastructure.</span>
  </a>
</div>
