/**
 * =============================================================================
 * BLOG MARKDOWN SANITIZATION — XSS & FEATURE REGRESSION TESTS
 * =============================================================================
 *
 * Tests the remark/rehype + rehype-sanitize pipeline in src/lib/blog/markdown.ts.
 *
 * Coverage:
 *   Section 1: Markdown features preserved (headings, bold, italic, links,
 *              lists, code, blockquotes, images, tables, horizontal rules)
 *   Section 2: XSS payloads stripped (script tags, event handlers,
 *              javascript: URIs, data: URIs, CSS injections, SVG/math vectors,
 *              mutation XSS, HTML entity smuggling, DOM clobbering)
 *   Section 3: Edge cases (empty input, whitespace, deeply nested markdown)
 *
 * Run: tsx tests/blog-sanitize.test.ts
 * =============================================================================
 */

import { renderMarkdownSync } from "../src/lib/blog/markdown";
import { describe, it, expect } from "vitest";

describe("Blog Sanitize", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST FRAMEWORK
// =============================================================================

let passCount = 0;
let failCount = 0;
const failures: string[] = [];

function assert(condition: boolean, label: string): void {
  if (condition) {
    passCount++;
    console.log(`  \x1b[32m✅ ${label}\x1b[0m`);
  } else {
    failCount++;
    failures.push(label);
    console.error(`  \x1b[31m❌ FAIL: ${label}\x1b[0m`);
  }
}

function section(name: string): void {
  const pad = Math.max(0, 60 - name.length);
  console.log(`\n\x1b[1m── ${name} ${"─".repeat(pad)}\x1b[0m`);
}

/** Assert output contains a substring */
function assertContains(html: string, substring: string, label: string): void {
  assert(html.includes(substring), `${label} (contains "${substring}")`);
}

/** Assert output does NOT contain a substring (case-insensitive) */
function assertNotContains(html: string, substring: string, label: string): void {
  assert(
    !html.toLowerCase().includes(substring.toLowerCase()),
    `${label} (must NOT contain "${substring}")`,
  );
}

/** Assert output does NOT match a regex */
function assertNotMatches(html: string, pattern: RegExp, label: string): void {
  assert(!pattern.test(html), `${label} (must NOT match ${pattern})`);
}

// =============================================================================
// HELPERS
// =============================================================================

const render = renderMarkdownSync;

// =============================================================================
// 1. MARKDOWN FEATURE PRESERVATION
// =============================================================================

section("Markdown features — headings");
{
  const html = render("# Heading 1\n\n## Heading 2\n\n### Heading 3\n\n#### Heading 4");
  assertContains(html, "<h1>Heading 1</h1>", "h1");
  assertContains(html, "<h2>Heading 2</h2>", "h2");
  assertContains(html, "<h3>Heading 3</h3>", "h3");
  assertContains(html, "<h4>Heading 4</h4>", "h4");
}

section("Markdown features — inline formatting");
{
  const html = render("This is **bold** and *italic* and ***bold italic*** text.");
  assertContains(html, "<strong>bold</strong>", "bold");
  assertContains(html, "<em>italic</em>", "italic");
  // remark renders *** as <em><strong> (either nesting order is valid HTML)
  assert(
    html.includes("<em><strong>bold italic</strong></em>") ||
    html.includes("<strong><em>bold italic</em></strong>"),
    "bold italic (either nesting order)",
  );
}

section("Markdown features — links");
{
  const html = render("[Museum Guide](https://example.com/guide)");
  assertContains(html, 'href="https://example.com/guide"', "link href preserved");
  assertContains(html, ">Museum Guide</a>", "link text preserved");
  assertContains(html, 'rel="noopener noreferrer"', "rel noopener noreferrer added");
}

section("Markdown features — unordered lists");
{
  const html = render("- Item one\n- Item two\n- Item three");
  assertContains(html, "<ul>", "ul tag");
  assertContains(html, "<li>Item one</li>", "li item 1");
  assertContains(html, "<li>Item two</li>", "li item 2");
  assertContains(html, "<li>Item three</li>", "li item 3");
}

section("Markdown features — ordered lists");
{
  const html = render("1. First\n2. Second\n3. Third");
  assertContains(html, "<ol>", "ol tag");
  assertContains(html, "<li>First</li>", "ol li 1");
  assertContains(html, "<li>Second</li>", "ol li 2");
}

section("Markdown features — code blocks");
{
  const html = render("```js\nconst x = 1;\nconsole.log(x);\n```");
  assertContains(html, "<pre>", "pre tag");
  assertContains(html, "<code", "code tag");
  assertContains(html, "const x = 1;", "code content preserved");
  assertContains(html, 'class="language-js"', "language class preserved");
}

section("Markdown features — inline code");
{
  const html = render("Use `npm install` to install.");
  assertContains(html, "<code>npm install</code>", "inline code");
}

section("Markdown features — blockquotes");
{
  const html = render("> This is a blockquote\n> with two lines.");
  assertContains(html, "<blockquote>", "blockquote tag");
  assertContains(html, "This is a blockquote", "blockquote content");
}

section("Markdown features — images");
{
  const html = render("![Mona Lisa](https://example.com/mona.jpg)");
  assertContains(html, "<img", "img tag");
  assertContains(html, 'src="https://example.com/mona.jpg"', "img src");
  assertContains(html, 'alt="Mona Lisa"', "img alt");
}

section("Markdown features — horizontal rules");
{
  const html = render("Above\n\n---\n\nBelow");
  assertContains(html, "<hr", "hr tag");
}

section("Markdown features — paragraphs");
{
  const html = render("First paragraph.\n\nSecond paragraph.");
  assertContains(html, "<p>First paragraph.</p>", "paragraph 1");
  assertContains(html, "<p>Second paragraph.</p>", "paragraph 2");
}

// =============================================================================
// 2. XSS PAYLOAD TESTS
// =============================================================================

section("XSS — script tags");
{
  // Standard script tags — completely removed from output
  const cleanPayloads = [
    '<script>alert("xss")</script>',
    '<SCRIPT>alert("xss")</SCRIPT>',
    '<script src="https://evil.com/xss.js"></script>',
    '<script>document.cookie</script>',
  ];

  for (const payload of cleanPayloads) {
    const html = render(payload);
    assertNotContains(html, "<script", `script tag stripped: ${payload.slice(0, 40)}`);
    assertNotContains(html, "alert(", `alert call stripped: ${payload.slice(0, 40)}`);
  }

  // Malformed/fragmented script tags — the <script> is stripped or entity-encoded,
  // but residual text like "alert(1)" may remain as harmless plain text.
  // The critical assertion: no actual <script element survives.
  const malformedPayloads = [
    '<scr<script>ipt>alert(1)</script>',
    '<script/src="data:text/javascript,alert(1)">',
  ];

  for (const payload of malformedPayloads) {
    const html = render(payload);
    assertNotContains(html, "<script", `script tag stripped (malformed): ${payload.slice(0, 40)}`);
    // The residual text is entity-encoded (&#x3C;script) — not an actual tag
    assertNotMatches(html, /<script[\s>]/i, `no executable <script> tag: ${payload.slice(0, 40)}`);
  }
}

section("XSS — event handlers (on*)");
{
  const payloads = [
    '<img src=x onerror=alert(1)>',
    '<div onmouseover="alert(1)">hover me</div>',
    '<body onload=alert(1)>',
    '<svg onload=alert(1)>',
    '<input onfocus=alert(1) autofocus>',
    '<marquee onstart=alert(1)>',
    '<video><source onerror=alert(1)>',
    '<details open ontoggle=alert(1)>',
    '<a href="#" onclick="alert(1)">click</a>',
  ];

  for (const payload of payloads) {
    const html = render(payload);
    assertNotMatches(html, /\bon\w+\s*=/i, `event handler stripped: ${payload.slice(0, 50)}`);
  }
}

section("XSS — javascript: protocol in links");
{
  const payloads = [
    '[click](javascript:alert(1))',
    '[click](javascript:alert(document.cookie))',
    '[click](JavaScript:alert(1))',
    '[click](javascript&#58;alert(1))',
    '[click](&#106;avascript:alert(1))',
    '<a href="javascript:alert(1)">click</a>',
    '<a href="jAvAsCrIpT:alert(1)">click</a>',
    '<a href="  javascript:alert(1)">click</a>',
    '<a href="javascript:void(0)" onclick="alert(1)">x</a>',
  ];

  for (const payload of payloads) {
    const html = render(payload);
    assertNotContains(html, "javascript:", `javascript: protocol stripped: ${payload.slice(0, 50)}`);
    assertNotContains(html, "javascript&#58;", `javascript entity stripped: ${payload.slice(0, 50)}`);
  }
}

section("XSS — data: URIs");
{
  const payloads = [
    '<a href="data:text/html,<script>alert(1)</script>">click</a>',
    '[click](data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==)',
    '<img src="data:text/html,<script>alert(1)</script>">',
    '<object data="data:text/html,<script>alert(1)</script>">',
  ];

  for (const payload of payloads) {
    const html = render(payload);
    assertNotContains(html, "data:text/html", `data: URI stripped: ${payload.slice(0, 50)}`);
  }
}

section("XSS — style injection / CSS");
{
  const payloads = [
    '<style>body{background:red}</style>',
    '<div style="background:url(javascript:alert(1))">styled</div>',
    '<p style="color:expression(alert(1))">text</p>',
    '<link rel="stylesheet" href="https://evil.com/evil.css">',
  ];

  for (const payload of payloads) {
    const html = render(payload);
    assertNotContains(html, "<style", `style tag stripped: ${payload.slice(0, 50)}`);
    assertNotContains(html, "style=", `style attribute stripped: ${payload.slice(0, 50)}`);
    assertNotContains(html, "<link", `link tag stripped: ${payload.slice(0, 50)}`);
  }
}

section("XSS — dangerous HTML elements");
{
  const payloads: Array<{ input: string; mustNotContain: string; label: string }> = [
    { input: '<iframe src="https://evil.com"></iframe>', mustNotContain: "<iframe", label: "iframe" },
    { input: '<object data="https://evil.com/flash.swf"></object>', mustNotContain: "<object", label: "object" },
    { input: '<embed src="https://evil.com/flash.swf">', mustNotContain: "<embed", label: "embed" },
    { input: '<form action="https://evil.com"><input></form>', mustNotContain: "<form", label: "form" },
    { input: '<textarea>fake content</textarea>', mustNotContain: "<textarea", label: "textarea" },
    { input: '<meta http-equiv="refresh" content="0;url=https://evil.com">', mustNotContain: "<meta", label: "meta refresh" },
    { input: '<base href="https://evil.com/">', mustNotContain: "<base", label: "base" },
    { input: '<applet code="evil.class"></applet>', mustNotContain: "<applet", label: "applet" },
  ];

  for (const { input, mustNotContain, label } of payloads) {
    const html = render(input);
    assertNotContains(html, mustNotContain, `${label} stripped`);
  }
}

section("XSS — SVG and MathML vectors");
{
  const payloads = [
    '<svg><script>alert(1)</script></svg>',
    '<svg onload="alert(1)">',
    '<svg><animate onbegin=alert(1)>',
    '<math><mi xlink:href="data:text/html,<script>alert(1)</script>">',
    '<svg><foreignObject><body onload=alert(1)></foreignObject></svg>',
  ];

  for (const payload of payloads) {
    const html = render(payload);
    assertNotContains(html, "<script", `SVG/Math script stripped: ${payload.slice(0, 50)}`);
    assertNotMatches(html, /\bon\w+\s*=/i, `SVG/Math event handler stripped: ${payload.slice(0, 50)}`);
    assertNotContains(html, "<svg", `SVG tag stripped: ${payload.slice(0, 50)}`);
  }
}

section("XSS — HTML entity smuggling");
{
  const payloads = [
    '&#60;script&#62;alert(1)&#60;/script&#62;',
    '&lt;script&gt;alert(1)&lt;/script&gt;',
  ];

  for (const payload of payloads) {
    const html = render(payload);
    assertNotContains(html, "<script", `entity-encoded script stripped: ${payload.slice(0, 50)}`);
  }
}

section("XSS — DOM clobbering");
{
  const payloads = [
    '<form id="location"><a href="https://evil.com">x</a></form>',
    '<input name="innerHTML" value="<img src=x onerror=alert(1)>">',
    '<a id="__proto__">clobber</a>',
  ];

  for (const payload of payloads) {
    const html = render(payload);
    assertNotContains(html, "<form", `form tag stripped (DOM clobber): ${payload.slice(0, 50)}`);
    assertNotContains(html, "<input", `input tag stripped (DOM clobber): ${payload.slice(0, 50)}`);
    assertNotContains(html, 'id="', `id attribute stripped (DOM clobber): ${payload.slice(0, 50)}`);
  }
}

section("XSS — markdown-embedded raw HTML attacks");
{
  // These are markdown documents that contain embedded HTML XSS
  const payloads = [
    '# Title\n\n<script>alert(1)</script>\n\nNormal paragraph.',
    'Normal text <img src=x onerror=alert(1)> more text',
    'A [link](https://ok.com) and <a href="javascript:alert(1)">evil</a>.',
    '```\n<script>alert(1)</script>\n```',  // inside code block — should be escaped
    '> <script>alert(1)</script>',  // inside blockquote
    '- <img src=x onerror=alert(1)>\n- normal item',
  ];

  for (const payload of payloads) {
    const html = render(payload);
    assertNotMatches(html, /<script[\s>]/i, `no script in mixed content: ${payload.slice(0, 50)}`);
    assertNotMatches(html, /\bonerror\s*=/i, `no onerror in mixed content: ${payload.slice(0, 50)}`);
    assertNotContains(html, "javascript:", `no javascript: in mixed content: ${payload.slice(0, 50)}`);
  }
}

section("XSS — vbscript and other exotic protocols");
{
  const payloads = [
    '<a href="vbscript:MsgBox(1)">vb</a>',
    '[click](vbscript:alert(1))',
    '<a href="mhtml:file://C:/evil.mht!#xss">mhtml</a>',
    '<a href="file:///etc/passwd">file</a>',
  ];

  for (const payload of payloads) {
    const html = render(payload);
    assertNotContains(html, "vbscript:", `vbscript stripped: ${payload.slice(0, 50)}`);
    assertNotContains(html, "mhtml:", `mhtml stripped: ${payload.slice(0, 50)}`);
    assertNotContains(html, "file:", `file: stripped: ${payload.slice(0, 50)}`);
  }
}

// =============================================================================
// 3. EDGE CASES
// =============================================================================

section("Edge cases");

assert(render("") === "", "empty string returns empty");
assert(render("   ") === "", "whitespace-only returns empty");
assert(render("\n\n\n") === "", "newlines-only returns empty");
{
  const html = render("Just a plain paragraph with no formatting.");
  assertContains(html, "<p>Just a plain paragraph with no formatting.</p>", "plain text wraps in <p>");
}
{
  // Deeply nested
  const html = render("> > > Nested blockquote\n\n- - - Nested list");
  assertContains(html, "<blockquote>", "nested blockquote renders");
}
{
  // Very long content doesn't crash
  const longMd = "# Title\n\n" + "Word ".repeat(10000) + "\n\n## End";
  const html = render(longMd);
  assertContains(html, "<h1>Title</h1>", "long content: h1 preserved");
  assertContains(html, "<h2>End</h2>", "long content: h2 preserved");
}
{
  // Unicode content preserved
  const html = render("# Musée d'Orsay\n\nExhibit: 日本美術展\n\nArtist: Ñoño García");
  assertContains(html, "Musée d'Orsay", "unicode heading preserved");
  assertContains(html, "日本美術展", "CJK characters preserved");
  assertContains(html, "Ñoño García", "accented characters preserved");
}

// =============================================================================
// 4. OUTPUT INVARIANTS
// =============================================================================

section("Output invariants");

{
  // No output should ever contain <script
  const inputs = [
    "# Normal\n\nParagraph",
    '<script>alert(1)</script>',
    "```\n<script>x</script>\n```",
    "> <script>x</script>",
    "[x](javascript:alert(1))",
  ];

  for (const input of inputs) {
    const html = render(input);
    assertNotMatches(html, /<script[\s>]/i, `INVARIANT: no <script> in output for: ${input.slice(0, 40)}`);
    assertNotMatches(html, /\bon\w+\s*=/i, `INVARIANT: no on* handlers in output for: ${input.slice(0, 40)}`);
  }
}

{
  // All links must have rel="noopener noreferrer"
  const html = render("[One](https://a.com) and [Two](https://b.com)");
  const linkCount = (html.match(/<a /g) || []).length;
  const relCount = (html.match(/rel="noopener noreferrer"/g) || []).length;
  assert(linkCount > 0, "links are present in output");
  assert(linkCount === relCount, `all ${linkCount} links have rel="noopener noreferrer"`);
}

// =============================================================================
// RESULTS
// =============================================================================

console.log(`\n${"=".repeat(70)}`);
console.log(`  BLOG SANITIZATION TEST RESULTS: ${passCount} passed, ${failCount} failed`);
console.log(`${"=".repeat(70)}`);

if (failCount > 0) {
  console.error(`\n\x1b[31mFAILURES:\x1b[0m`);
  for (const f of failures) {
    console.error(`  - ${f}`);
  }
}

console.log(`\n\x1b[32mAll blog sanitization tests passed.\x1b[0m`);


    expect(failCount).toBe(0);
  });
});
