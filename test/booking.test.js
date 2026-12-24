const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const page = readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const bookingScript = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((match) => match[1])
  .find((script) => script.includes("function sendWhatsApp"));

assert.ok(bookingScript, "booking script should be present in index.html");

test("booking submission appends to saved bookings without replacing them", () => {
  const existingBooking = {
    name: "Previous customer",
    phone: "01000000000",
    pack: "স্ট্যান্ডার্ড",
    msg: "Already saved",
  };
  const values = {
    name: "New customer",
    phone: "01111111111",
    package: "প্রিমিয়াম",
    message: "Please call me",
  };
  const storage = new Map([["bookings", JSON.stringify([existingBooking])]]);
  const openedUrls = [];
  const context = {
    document: {
      getElementById: (id) => ({ value: values[id] }),
    },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    window: { open: (url) => openedUrls.push(url) },
    alert: () => {},
  };

  vm.runInNewContext(bookingScript, context);
  context.sendWhatsApp();

  assert.deepEqual(JSON.parse(storage.get("bookings")), [
    existingBooking,
    {
      name: values.name,
      phone: values.phone,
      pack: values.package,
      msg: values.message,
    },
  ]);
  assert.equal(openedUrls.length, 1);
  assert.match(openedUrls[0], /^https:\/\/wa\.me\/8801613008482\?text=/);
});
