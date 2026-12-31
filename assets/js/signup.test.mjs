import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("./signup.js", import.meta.url), "utf8");

// A minimal page: like a browser, disabling the focused button drops focus to the body.
function load(reply) {
  const body = {};
  let submit;
  let settle;
  const page = { activeElement: body, body };
  const attributes = new Map();
  let requests = 0;
  const button = {
    setAttribute: (name, value) => attributes.set(name, value),
    removeAttribute: (name) => attributes.delete(name),
    getAttribute: (name) => attributes.get(name) ?? null,
    off: false,
    get disabled() { return this.off; },
    set disabled(value) {
      this.off = value;
      if (value && page.activeElement === this) page.activeElement = body;
    },
    focus() { if (!this.off) page.activeElement = this; },
  };
  const status = { textContent: "" };
  const form = {
    action: "https://signup.invalid/api/subscribe",
    querySelector: () => button,
    addEventListener: (_type, fn) => { submit = fn; },
    reset() {},
  };
  page.getElementById = (id) => (id === "signup-form" ? form : status);
  vm.runInNewContext(source, {
    document: page,
    FormData: class { forEach() {} },
    fetch: () => new Promise((resolve, reject) => {
      requests += 1;
      settle = () => (reply === "offline"
        ? reject(new Error("offline"))
        : resolve({ ok: reply === "success", text: async () => JSON.stringify({ ok: reply === "success" }) }));
    }),
  });
  return {
    page,
    button,
    status,
    requests: () => requests,
    submit: () => submit({ preventDefault() {} }),
    async finish() {
      settle();
      await new Promise((resolve) => setImmediate(resolve));
    },
  };
}

const replies = {
  success: "You are on the list.",
  failure: "Something went wrong. Please try again.",
  offline: "Something went wrong. Please try again.",
};

for (const [reply, message] of Object.entries(replies)) {
  test(`${reply}: the button keeps focus during and after the request`, async () => {
    const env = load(reply);
    env.button.focus();
    env.submit();
    assert.equal(env.page.activeElement, env.button);
    assert.equal(env.button.disabled, false);
    assert.equal(env.button.getAttribute("aria-disabled"), "true");
    await env.finish();
    assert.equal(env.status.textContent, message);
    assert.equal(env.button.getAttribute("aria-disabled"), null);
    assert.equal(env.page.activeElement, env.button);
  });

  test(`${reply}: a second submit while pending sends nothing`, async () => {
    const env = load(reply);
    env.submit();
    env.submit();
    assert.equal(env.requests(), 1);
    await env.finish();
    env.submit();
    assert.equal(env.requests(), 2);
  });

  test(`${reply}: focus stays where the user moved it`, async () => {
    const env = load(reply);
    env.button.focus();
    env.submit();
    const elsewhere = {};
    env.page.activeElement = elsewhere;
    await env.finish();
    assert.equal(env.page.activeElement, elsewhere);
  });
}
