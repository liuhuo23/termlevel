import { expect, open, test } from "nsh/test";

const base = { platform: "macos" as const, width: 1200, height: 780, colorScheme: "dark" as const, modules: { "termlevel/native": { "Runtime.previewMode": true } } };

test("the app's locales files translate UI strings", async () => {
  const app = await open("./fixtures/I18nFixture.tsx", { ...base, locale: "zh-CN" });
  await app.waitFor("text:会话");
  const texts = app.texts();
  expect(texts).toContain("新建终端");
  expect(texts).toContain("立即生效。已打开的终端保持挂载。");
  expect(texts).toContain("设置");
  // Texts that are not messages pass through untouched.
  expect(texts).toContain("locales/zh.yml");
  // A templated message without a translation still fills its arguments.
  expect(texts).toContain("Item 3");
  expect(texts).toContain("Open 2 tabs");
  app.dispose();
});

test("English is the source language", async () => {
  const app = await open("./fixtures/I18nFixture.tsx", { ...base, locale: "en-US" });
  await app.waitFor("text:Sessions");
  expect(app.texts()).toContain("New terminal");
  expect(app.texts()).toContain("Applies immediately. Open terminals stay mounted.");
  app.dispose();
});

test("the saved language applies at launch", async () => {
  const app = await open("./fixtures/RestoreFixture.tsx", {
    ...base,
    locale: "en-US",
    storage: { settings: JSON.stringify({ version: 1, language: "zh" }) },
  });
  await app.waitFor("text:会话");
  expect(app.texts()).toContain("新建终端");
  app.dispose();
});

test("choosing a language in Settings switches the interface live and is saved", async () => {
  const app = await open("./fixtures/RestoreFixture.tsx", { ...base, locale: "en-US" });
  await app.waitFor("text:Sessions");
  await app.press("id:settings");
  await app.waitFor("id:language-zh");
  await app.press("id:language-zh");
  await app.waitFor("text:语言");
  expect(app.texts()).toContain("外观");
  await app.waitUntil(() => !!app.storage().settings && JSON.parse(app.storage().settings).language === "zh");
  await app.press("id:language-en");
  await app.waitFor("text:Language");
  app.dispose();
});
