import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isForUser } from "../../src/lib/realtime/audience";

const student = { id: "u-student", role: "STUDENT" as const };
const otherStudent = { id: "u-other", role: "STUDENT" as const };
const curator = { id: "u-curator", role: "CURATOR" as const };
const admin = { id: "u-admin", role: "ADMIN" as const };

describe("realtime audience", () => {
  it("баланс видит только владелец", () => {
    const audience = { userIds: ["u-student"] };
    assert.equal(isForUser(audience, student), true);
    assert.equal(isForUser(audience, otherStudent), false);
    assert.equal(isForUser(audience, curator), false);
    assert.equal(isForUser(audience, admin), false);
  });

  it("событие заявки получают владелец и сотрудники", () => {
    const audience = { userIds: ["u-student"], staff: true };
    assert.equal(isForUser(audience, student), true);
    assert.equal(isForUser(audience, curator), true);
    assert.equal(isForUser(audience, admin), true);
    assert.equal(isForUser(audience, otherStudent), false);
  });

  it("счётчики заявок — только администраторы", () => {
    const audience = { admins: true };
    assert.equal(isForUser(audience, admin), true);
    assert.equal(isForUser(audience, curator), false);
    assert.equal(isForUser(audience, student), false);
  });

  it("пустая аудитория не отдаёт событие никому", () => {
    assert.equal(isForUser({}, admin), false);
    assert.equal(isForUser({}, student), false);
  });
});
