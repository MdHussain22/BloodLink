import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
test(
  "Account, matching, access control, concurrency and notifications",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    process.env.JWT_SECRET = randomUUID();
    const { default: app } = await import("./server/app.js");
    const { pool } = await import("./server/config/db.js");
    const server = app.listen(0);
    t.after(async () => {
      server.close();
      await pool.end();
    });
    async function api(
      path,
      token,
      body,
      expected = 200,
      method = body ? "POST" : "GET",
    ) {
      const r = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/" + path,
        {
          method,
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: "Bearer " + token } : {}),
          },
          body: JSON.stringify(body),
        },
      );
      const data = await r.json();
      if (expected)
        assert.equal(
          r.status,
          expected,
          path + " " + r.status + " " + data.message,
        );
      return { ...data, code: r.status };
    }
    const city = "Test " + randomUUID(),
      password = randomUUID();
    const account = async (name, bloodGroup = "O-") => {
      const email = randomUUID() + "@example.org";
      const { token } = await api(
        "auth/register",
        null,
        { name, city, bloodGroup, password, email },
        201,
      );
      await api("auth/login", null, { email, password });
      await api(
        "donors/availability",
        token,
        { available: true },
        200,
        "PATCH",
      );
      return token;
    };
    const owner = await account("Owner"),
      a = await account("First"),
      b = await account("Second"),
      other = await account("Third", "AB+");
    const body = {
      bloodGroup: "O-",
      units: 1,
      hospital: "Demo",
      city,
      notes: "private",
    };
    const { request, potentialDonorsNotified } = await api(
      "requests",
      owner,
      body,
      201,
    );
    assert.equal(potentialDonorsNotified, 2);
    const path = "requests/" + request._id;
    assert.equal((await api(path)).request.notes, undefined);
    await api(path + "/accept", owner, {}, 409);
    await api(path + "/accept", other, {}, 409);
    const results = await Promise.all(
      [a, b].map((x) => api(path + "/accept", x, {}, 0)),
    );
    assert.deepEqual(results.map((x) => x.code).sort(), [200, 409]);
    const donor = results[0].code === 200 ? a : b;
    assert.ok((await api(path, donor)).request.contacts.requester.email);
    assert.ok((await api(path, owner)).request.contacts.donor.email);
    assert.equal((await api(path, other)).request.contacts, undefined);
    assert.equal((await api("notifications", owner)).notifications.length, 1);
    await api(path + "/fulfill", donor, {}, 409);
    await api(path + "/fulfill", owner, {});
    await api(path, null, undefined, 404, "GET");
    assert.equal((await api(path, donor)).request.contacts, undefined);
    const second = await api("requests", owner, body, 201);
    await api("requests/" + second.request._id + "/cancel", owner, {});
  },
);
