// k6 load test (FR-M12-06, Plan 10.7). Owner: Person C.
//   npx tsx loadtest/prepare.ts            (once, against a disposable *_loadtest database)
//   k6 run -e BASE_URL=http://localhost:3000 loadtest/checkin.js
// Scenarios:
//   checkin  300 employees check in over 5 minutes (each once), through the real check-in server action
//   browse   100 concurrent users open the leave and agents pages for 5 minutes
//   agents   20 agents across 300 employees: PLANNED until the agent executor (B) runs real agents
// Targets: check-in p95 < 500 ms, pages p95 < 1.5 s, errors < 0.5 percent.
import http from "k6/http";
import { check, sleep } from "k6";
import { SharedArray } from "k6/data";
import exec from "k6/execution";

const BASE = __ENV.BASE_URL || "http://localhost:3000";
const prep = JSON.parse(open("./.sessions.json"));
const cookies = new SharedArray("cookies", () => prep.cookies);
const CHECKINS = Number(__ENV.CHECKINS || cookies.length);
const BROWSERS = Number(__ENV.BROWSERS || 100);
const DURATION = __ENV.DURATION || "5m";

export const options = {
  scenarios: {
    // 300 check-ins spread evenly over 5 minutes (one per second), each employee once.
    checkin: {
      executor: "constant-arrival-rate",
      exec: "checkIn",
      rate: CHECKINS,
      timeUnit: DURATION,
      duration: DURATION,
      preAllocatedVUs: 20,
      maxVUs: 100,
    },
    browse: {
      executor: "constant-vus",
      exec: "browse",
      vus: BROWSERS,
      duration: DURATION,
    },
  },
  thresholds: {
    "http_req_duration{scenario:checkin}": ["p(95)<500"],
    "http_req_duration{scenario:browse}": ["p(95)<1500"],
    "http_req_failed": ["rate<0.005"],
    "checks": ["rate>0.995"],
  },
};

const jar = (i) => ({ cookies: { orq_session_v3: cookies[i % cookies.length] } });

export function checkIn() {
  const i = exec.scenario.iterationInTest;
  const res = http.post(`${BASE}/attendance`, "[]", {
    ...jar(i),
    headers: { "Next-Action": prep.checkInAction, "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component" },
    tags: { name: "check-in" },
  });
  check(res, { "check-in 200": (r) => r.status === 200, "check-in ok": (r) => r.body && r.body.includes('"ok":true') });
}

export function browse() {
  // Employees open the leave page; admins open the agents page (employees cannot see it).
  const i = exec.vu.idInTest;
  const agents = i % 2 === 1;
  const page = agents ? "/agents" : "/leave";
  const params = agents ? { cookies: { orq_session_v3: prep.adminCookie } } : jar(i);
  const res = http.get(`${BASE}${page}`, { ...params, tags: { name: page }, redirects: 0 });
  check(res, { "page 200": (r) => r.status === 200 });
  sleep(1 + Math.random() * 2);
}
