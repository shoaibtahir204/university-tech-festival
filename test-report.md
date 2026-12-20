# CSC336 P41 audit and test report

Audit date: 2026-12-20. The source tree was inspected, a complete 294-case checklist is in [requirements-checklist.md](requirements-checklist.md), and the following matrix records verified outcomes. PASS is reserved for executed checks. Source-only coverage is described in findings, not marked PASS.

## A. Overall testing summary

| Status | Count |
|---|---:|
| PASS | 6 |
| FAIL | 0 |
| PARTIAL | 4 |
| NOT TESTED | 284 |
| BLOCKED | 0 numbered cases |
| Total | 294 |

The original 294-case checklist counts above predate the supplemental isolated regression run documented in Section C.

## B. Test results

| Test ID | Requirement | Status | Actual result |
|---|---|---|---|
| TC-001 | Verify administrator login. | PASS | POST /api/auth/login returned 200 for the documented admin account; role Admin. |
| TC-002 | Verify organizer login. | PASS | POST /api/auth/login returned 200 for the documented organizer account; role Organizer. |
| TC-003 | Verify participant login. | PASS | POST /api/auth/login returned 200 for the documented participant account; role Participant. |
| TC-004 | Verify all three judge accounts can log in independently. | PARTIAL | The documented judge account logged in with 200 and role Judge. Database contains one judge account, so three independent judge accounts were unavailable. |
| TC-005 | Verify invalid credentials are rejected. | PASS | Wrong password returned HTTP 401. |
| TC-006 | Verify expired or invalid tokens are rejected. | PARTIAL | Malformed/invalid bearer token returned HTTP 401. Expired-token behavior was not separately exercised. |
| TC-007 | Verify unauthenticated users cannot access protected APIs. | PASS | GET /api/venues on current-source backend returned HTTP 401 without a token. |
| TC-008 | Verify participants cannot access administrator APIs. | PASS | Organizer, Participant, and Judge direct GET requests to the Admin-only venue endpoint each returned HTTP 403. |
| TC-009 | Verify organizers cannot modify events they do not own. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-010 | Verify judges cannot access competitions that are not assigned to them. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-011 | Verify one judge cannot access another judge's private drafts. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-012 | Verify frontend role restrictions and backend authorization agree. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-013 | Attempt unauthorized direct API requests, not just UI navigation. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-014 | Verify the festival program is publicly accessible. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-015 | Verify the festival contains three program days. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-016 | Browse events by day. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-017 | Browse events by venue. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-018 | Open event details. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-019 | Verify remaining places are calculated correctly. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-020 | Verify published unscheduled events remain available for registration. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-021 | Verify unscheduled events are clearly identified. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-022 | Verify participant confirmed sessions appear in chronological order. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-023 | Verify waiting-list commitments appear separately. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-024 | Verify unscheduled commitments appear separately. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-025 | Create a venue with valid information. | PARTIAL | Static review found venue audit writes could not validate because event was required while set to null. Schema fix applied; no venue was created in the live database and the mutation was not rerun. |
| TC-026 | Attempt to create two venues with the same code. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-027 | Attempt to create a venue with an empty name. | PARTIAL | Static review found whitespace-only names were not rejected as client input. Explicit HTTP 400 validation was added; the endpoint was not dynamically exercised. |
| TC-028 | Attempt to create a venue with zero seats. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-029 | Attempt to create a venue with negative seats. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-030 | Verify venue codes are unique. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-031 | Verify workshop capacity requires one seat per advertised place. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-032 | Verify competition capacity requires four seats per advertised team. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-033 | Verify competition seat calculations use maximum advertised capacity, not current enrollment. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-034 | Attempt to reduce venue capacity below existing allocations. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-035 | Verify invalid capacity reduction is rejected without damaging existing allocations. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-036 | Schedule an owned event successfully. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-037 | Attempt to schedule an event owned by another organizer. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-038 | Verify valid festival-day assignment. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-039 | Verify sessions can start at 09:00. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-040 | Verify sessions can end at 18:00. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-041 | Reject sessions before 09:00. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-042 | Reject sessions after 18:00. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-043 | Reject session times that are not on the hour or half hour. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-044 | Reject zero-duration sessions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-045 | Reject negative-duration sessions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-046 | Verify Pakistan timezone handling. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-047 | Verify back-to-back sessions are allowed. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-048 | Reject overlapping venue sessions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-049 | Reject overlapping confirmed participant sessions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-050 | Reject overlapping assigned judge sessions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-051 | Successfully move an already allocated event to another available session. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-052 | Verify an allocated event cannot revert to unscheduled status. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-053 | Verify rejected scheduling changes preserve the original allocation. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-054 | Verify conflict responses identify affected records without exposing another event's private roster. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-055 | Verify confirmed participants receive notifications after first allocation. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-056 | Verify confirmed participants receive notifications after successful rescheduling. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-057 | Verify organizers can retrieve the current event allocation. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-058 | Open two independent organizer sessions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-059 | Attempt simultaneous reservations for the same venue and overlapping session. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-060 | Attempt simultaneous bookings for the last available event places. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-061 | Read an event's current session version in two sessions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-062 | Update the event from the first session. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-063 | Attempt an update from the second session using its old version. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-064 | Verify the original successful allocation remains intact. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-065 | Refresh both sessions and verify consistent database state. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-066 | Test concurrent payment verification. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-067 | Test concurrent refund installments. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-068 | Test concurrent waiting-list allocation. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-069 | Verify no race condition causes duplicate allocations or financial transactions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-070 | Register a participant in an available workshop. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-071 | Register a valid team in a competition. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-072 | Attempt confirmation when one team member has a conflicting confirmed session. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-073 | Verify participants can join a full event's waiting list. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-074 | Verify participant maximum allowance is four confirmed entries. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-075 | Attempt a fifth confirmed entry. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-076 | Verify waiting-list claims do not incorrectly count as confirmed entries. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-077 | Verify awarded claims immediately count against every member's allowance. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-078 | Verify vacancy allocation prioritizes the largest entry capacity first. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-079 | Verify ascending event-code tie-breaking. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-080 | Verify division priority C, A, B. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-081 | Verify highest priority within each division. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-082 | Verify original queue order is respected. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-083 | Verify skipped claims retain their queue positions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-084 | Verify allocation after schedule changes. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-085 | Verify allocation after withdrawal. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-086 | Verify ineligible claims are skipped correctly. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-087 | Verify no participant is allocated into overlapping sessions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-088 | Verify every confirmed registration receives exactly one invoice. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-089 | Verify registrations confirmed before program release also receive invoices. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-090 | Verify a confirmation strictly before the registration midpoint receives a 10% discount. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-091 | Verify confirmation exactly at the midpoint receives no discount. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-092 | Verify confirmation after the midpoint receives no discount. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-093 | Verify waiting-list time does not determine discount eligibility. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-094 | Verify original confirmation time determines the invoice amount. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-095 | Verify rounding uses nearest whole rupee with halves rounded upward. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-096 | Verify invoice amount cannot change simply because time passes. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-097 | Verify duplicate invoice creation is prevented. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-098 | Submit a valid simulated payment. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-099 | Verify workshop entrant payment authorization. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-100 | Verify only the recorded team captain can submit team payment. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-101 | Reject payment submission from an unauthorized team member. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-102 | Reject payment below outstanding balance. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-103 | Reject payment above outstanding balance if full exact-balance payment is required. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-104 | Verify zero-charge invoices are immediately settled. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-105 | Reject another pending payment submission for the same entry. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-106 | Verify administrator can verify a pending payment. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-107 | Verify administrator can reject a pending payment. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-108 | Verify rejection reason is mandatory and recorded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-109 | Verify payment references are unique across the entire festival. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-110 | Test references with different capitalization. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-111 | Test references with leading and trailing whitespace. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-112 | Verify rejected references cannot be reused. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-113 | Verify replacement payments require fresh references. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-114 | Reject additional payments for settled invoices. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-115 | Verify financial history is preserved. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-116 | Verify every submitted roster member can access their entry statement. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-117 | Verify access remains available after withdrawal. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-118 | Verify original fee is displayed. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-119 | Verify discount is displayed. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-120 | Verify final charge is displayed. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-121 | Verify verified payments are displayed. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-122 | Verify outstanding balance is displayed. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-123 | Verify refund entitlement is displayed. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-124 | Verify refund installments are displayed. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-125 | Verify refund still due is displayed. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-126 | Verify administrators can retrieve statements using entry ID. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-127 | Verify administrators can retrieve statements using payment reference. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-128 | Verify a later registration creates a separate financial statement. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-129 | Attempt to open attendance before registration closes. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-130 | Attempt to open attendance for an unscheduled event. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-131 | Open attendance for a scheduled event after registration closes. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-132 | Verify venue, session and roster are fixed. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-133 | Mark a fully settled participant present. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-134 | Mark a fully settled participant absent. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-135 | Attempt to mark an unsettled participant present. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-136 | Attempt to finalize attendance while decisions are missing. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-137 | Finalize complete attendance. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-138 | Attempt to revise final attendance. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-139 | Perform voluntary withdrawal. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-140 | Verify voluntary refund entitlement is 70% of verified payment. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-141 | Test refund rounding, including half-rupee values. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-142 | Perform organizer withdrawal. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-143 | Verify organizer withdrawal refund entitlement is 100%. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-144 | Verify outstanding balance is voided. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-145 | Verify pending payment is voided. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-146 | Verify previous financial records remain available. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-147 | Verify subsequent registration creates an independent statement. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-148 | Assign three distinct judges to a scheduled competition. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-149 | Attempt to assign the same judge twice. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-150 | Attempt to assign fewer than three judges. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-151 | Attempt to assign overlapping sessions to one judge. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-152 | Verify judges can access only assigned competitions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-153 | Submit the first evaluation and verify judge assignments become fixed. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-154 | Attempt to modify assignments after evaluation submission. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-155 | Verify workshops do not receive competitive scores. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-156 | Cancel a published event before attendance opens. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-157 | Attempt cancellation after attendance opens. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-158 | Verify canceled event cannot be reopened. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-159 | Verify venue is released. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-160 | Verify judges are released. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-161 | Verify active entries become withdrawn. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-162 | Verify pending invitations are ended. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-163 | Verify active schedules no longer contain the canceled session. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-164 | Verify public cancellation record remains visible. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-165 | Verify waiting-list allocation can continue for other events. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-166 | Verify nobody can register into the canceled event. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-167 | Verify all affected entrants receive notifications. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-168 | Verify previously withdrawn entries are included in cancellation refund calculations. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-169 | Verify verified payments become fully refundable. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-170 | Verify previous refund entitlement is replaced by cancellation entitlement. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-171 | Subtract amounts already refunded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-172 | Verify unpaid balances and pending payment submissions are voided. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-173 | Verify payment verification status at cancellation is preserved. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-174 | Create a valid refund installment. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-175 | Attempt installment exceeding unpaid refund entitlement. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-176 | Verify transaction IDs are unique. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-177 | Attempt to reuse a transaction ID for a different operation. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-178 | Create multiple valid installments. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-179 | Verify total refunds never exceed the entitlement. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-180 | Verify refund still due is calculated correctly. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-181 | Test simultaneous refund submissions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-182 | Test team with four roster members and three present. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-183 | Test team with five roster members and four present. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-184 | Test team with six roster members and five present. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-185 | Verify the captain is counted only once. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-186 | Verify captain absence prevents qualification even if the attendance percentage is sufficient. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-187 | Verify excluded teams receive a reason. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-188 | Verify excluded teams receive no rank. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-189 | Verify judges can evaluate only eligible teams after attendance is final. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-190 | Verify each judge can save an incomplete private draft. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-191 | Verify Design score accepts only whole numbers from 0 to 100. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-192 | Verify Execution score accepts only whole numbers from 0 to 100. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-193 | Verify Impact score accepts only whole numbers from 0 to 100. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-194 | Reject negative scores. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-195 | Reject scores greater than 100. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-196 | Reject decimal scores. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-197 | Reject submission if one criterion is missing. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-198 | Submit a complete evaluation. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-199 | Revise own submitted evaluation before publication. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-200 | Verify previous submitted version remains preserved. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-201 | Verify unfinished revision does not overwrite previous submitted score. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-202 | Verify author and festival timestamp are recorded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-203 | Verify one judge cannot edit another judge's evaluation. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-204 | Verify average Design score across three judges. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-205 | Verify average Execution score across three judges. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-206 | Verify average Impact score across three judges. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-207 | Verify weighted score calculation: | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-208 | Verify ranking uses unrounded final scores. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-209 | Verify higher unrounded Execution average breaks equal final-score ties. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-210 | Verify earlier original entry submission order breaks remaining ties. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-211 | Verify consecutive ranking starts at one. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-212 | Verify displayed scores use two decimal places and half-up rounding. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-213 | Verify calculations use current submitted versions rather than old revisions. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-214 | Attempt publication by a non-owner organizer. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-215 | Attempt publication before attendance is final. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-216 | Attempt publication when an eligible team has fewer than three submitted evaluations. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-217 | Attempt publication when no team qualifies. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-218 | Publish valid results. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-219 | Verify ordinary evaluation editing becomes locked. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-220 | Verify first publication is immutable. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-221 | Verify all eligible members receive notifications. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-222 | Verify visitors can select a competition. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-223 | Verify visitors can select a publication version. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-224 | Verify participants can view their criterion averages, score and rank. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-225 | Verify unpublished evaluations remain private. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-226 | Submit an appeal as the recorded captain of a ranked team. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-227 | Reject appeal from an unauthorized team member. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-228 | Reject appeal without written grounds. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-229 | Verify one challenge per criterion per competition. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-230 | Verify appeal starts at first publication. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-231 | Verify appeal deadline is exactly 18 festival hours after first publication. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-232 | Verify the closing instant is excluded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-233 | Verify subsequent publications do not restart the deadline. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-234 | Verify timely appeals remain actionable after festival closing. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-235 | Verify only administrators can decide appeals. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-236 | Verify written rejection reasons are mandatory. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-237 | Accept an appeal using a different certified whole score from 0 to 100. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-238 | Reject a certified score outside the valid range. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-239 | Verify original judge records remain unchanged. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-240 | Verify previous appeal decisions remain preserved. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-241 | Verify accepted appeals create exactly one new ranking for all teams. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-242 | Verify rejected appeals leave ranking unchanged. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-243 | Verify notifications reach the appellant and members whose ranks or displayed scores changed. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-244 | Verify decisions based on superseded rankings require fresh review. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-245 | Filter reports by organizer. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-246 | Filter reports by event. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-247 | Apply organizer and event filters jointly. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-248 | Verify entry counts by status. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-249 | Verify verified receipts. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-250 | Verify refunds paid. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-251 | Verify refunds outstanding. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-252 | Verify net cash retained. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-253 | Verify reports include withdrawn entries. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-254 | Verify canceled events are included correctly. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-255 | Verify refund installments are not double-counted. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-256 | Verify event allocation is recorded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-257 | Verify rescheduling is recorded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-258 | Verify payment submission is recorded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-259 | Verify payment verification and rejection are recorded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-260 | Verify withdrawal is recorded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-261 | Verify cancellation is recorded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-262 | Verify refund installment is recorded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-263 | Verify appeal submission and ruling are recorded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-264 | Verify result publication is recorded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-265 | Verify actor is correctly identified. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-266 | Verify festival timestamp is recorded. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-267 | Verify before-and-after values are preserved. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-268 | Verify automated actions identify their actor as System. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-269 | Verify audit records cannot be silently modified or deleted through unauthorized operations. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-270 | Repeat a successful payment verification request. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-271 | Repeat an allocation request. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-272 | Repeat a refund installment request with the same idempotency key. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-273 | Retry an identical request after simulating a lost response. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-274 | Reuse a transaction ID for a different operation. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-275 | Verify notification retries do not generate duplicate notifications. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-276 | Verify simultaneous requests cannot violate financial balances or capacity limits. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-277 | Every navigation link works. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-278 | Every form submits correctly. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-279 | Every button performs its intended operation. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-280 | Every dashboard displays real backend data. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-281 | Loading indicators appear correctly. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-282 | Success messages appear correctly. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-283 | Error messages appear correctly. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-284 | Invalid form inputs are handled. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-285 | Role-based navigation is correct. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-286 | Protected pages cannot be accessed by unauthorized roles. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-287 | Page refresh preserves valid authentication. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-288 | Data updates correctly after operations. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-289 | No console errors. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-290 | No failed network requests caused by incorrect API integration. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-291 | No broken images or missing components. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-292 | Responsive layouts work on desktop, tablet and mobile. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-293 | No fake buttons or nonfunctional features. | NOT TESTED | No runtime test executed; see findings and access limits. |
| TC-294 | No unnecessary duplicate pages or broken routes. | NOT TESTED | No runtime test executed; see findings and access limits. |

## C. Missing requirements and implementation risks

- Three independent Judge accounts are not present in the connected database; only `judge@fest.edu` exists.
- `IdempotencyKey` is defined but unused in controllers. Retry semantics and duplicate-notification prevention are not implemented/verified.
- Session reservation checks read overlapping allocations then insert/update without a shared venue lock or unique overlap constraint. Simultaneous reservations can race (TC-059).
- Session scheduling imports `JudgeAssignment` but does not use it to reject overlapping assigned judge sessions (TC-050). The participant-overlap check is limited to first allocation, so rescheduling can skip it (TC-049/TC-051).
- Refund installment limits are checked by reading current installments before inserting; simultaneous requests do not visibly contend on a shared invoice/entry write, so over-refund races remain a risk (TC-181).
- Appeal decision returns on superseded publication after opening a transaction without aborting/ending it; transaction cleanup is missing on that branch.
- Backend `npm test` is a placeholder (`Error: no test specified`). No unit, integration, concurrency, or browser E2E suite is configured.
- The development frontend is configured to call `http://localhost:5000`. That endpoint returned 404 for the newly added feature routes during this audit. A backend started from current source on port 5001 exposed those routes and passed the auth checks. Resolve the port 5000 process/configuration mismatch before relying on local integrated behavior.
- Production HTTPS, deployed CORS, Vercel environment values, deployed MongoDB writes, routing refresh, and secrets in deployed bundles were not verified.

## D. Fixed problems

- [backend/models/AuditTrail.js](backend/models/AuditTrail.js): made the event reference optional so festival-wide venue audit records can validate. Event-specific audit records still retain their event reference.
- [backend/controllers/venueController.js](backend/controllers/venueController.js): reject whitespace-only venue names with HTTP 400 validation before persistence.
- The audit schema fix was checked with Mongoose document validation: a venue-style record with `event: null` validates. A venue was not created in the connected database, so end-to-end venue write tests remain PARTIAL.

## E. Database verification

A read-only MongoDB ping and collection counts succeeded. No database writes were made. Snapshot counts: users 7, events 2, teams 2, team invitations 1, notifications 6, entries 1; venues, allocations, invoices, payments, evaluations, attendance, refund installments, publications, appeals, audit trails, and cancellations each 0. These counts do not prove relationship consistency or financial integrity. Transactions, indexes on the live database, race behavior, orphan records, and balances were not verified.

## F. Security verification

Executed direct API checks confirmed login for the four documented roles, invalid-password rejection, missing/invalid-token rejection, and Admin-only venue route enforcement. Other ownership and assignment rules were inspected in source only and remain untested. Frontend role guards are not treated as backend security proof.

## G. Deployment verification

The production deployment completed after the initial audit. Vercel reported deployment `READY` and aliased it to `https://university-tech-festival-ten.vercel.app`. Live read-only HTTPS checks returned 200 for the frontend, `/api/events`, and `/api/festival`; unauthenticated `/api/venues` returned 401. This confirms the deployed frontend and selected API routes respond. Production login, all role workflows, database mutation behavior, CORS/environment configuration, and full feature coverage remain untested. The initial local endpoint discrepancy (configured port 5000 vs source server on 5001) remains documented under missing requirements.

## H. Final assignment readiness

**NOT READY FOR FINAL SUBMISSION.** Only 6 of 294 numbered cases passed; 4 are partial and 284 remain untested. Critical scheduling, financial, judging, publication, appeal, audit, cancellation, concurrency, UI, and deployment requirements have not been verified, and source review identified remaining concurrency and appeal-cleanup risks.

## Verification commands and results

- `frontend: npm run build` â€” passed; Vite emitted a chunk-size warning for the 569.87 kB JS bundle.
- `frontend: npm run lint` â€” exit 0, 229 warnings, 0 errors. Warnings include many unused symbols and React hook initialization/unsafe-finally concerns.
- Backend JavaScript `node --check` across files â€” passed.
- `backend: npm test` â€” unavailable; script exits 1 with `Error: no test specified`.
- Current-source API instance on port 5001 â€” login and role checks described above passed. Server stopped after the checks.
- Mongoose schema validation â€” a venue-style audit record with `event: null` passed.
- Existing configured API port 5000 â€” feature routes returned 404 during this audit.

## C. Supplemental isolated regression run (2026-12-20)

`npm run test:isolated` passed against a uniquely named temporary MongoDB database. No production records were used or changed. Results: 2 tests passed, 0 failed, 0 skipped. The API integration test covered canonical schedule times, stale session versions, venue collision rejection, simultaneous venue reservations (one accepted, one rejected), participant conflict on registration and rescheduling, judge overlap rejection, cancellation blocked after attendance opens, event cancellation cleanup, payment and refund entitlement handling, public cancellation notices, team member invoice access, concurrent refund settlements, and refusal to republish a canceled event. The unit check covered adjacent and overlapping time ranges.

The earlier 294-row summary predates the follow-up production fixture and targeted runtime checks documented in Section F. The prompt-derived matrix in requirement-traceability.md is the current requirement-level status source.

## D. Corrections made during this audit

- Serialize venue and judge schedule changes and reject conflicting participant/judge sessions.
- Check participant conflicts during first registration and rescheduling, and allow teammates to open their shared entry invoice.
- Handle waiting-list conflicts, unique entry identifiers, and refund entitlements for voluntary withdrawal and organizer cancellation.
- Cancel events consistently across entries, payments, invitations, teams, schedules, and public notices; prevent cancellation after attendance starts and prevent republishing canceled events.
- Serialize refund and payment changes, reject invalid payment/refund amounts, and fix custom entry ID invoice lookup.
- Show public cancellation notices and next deadlines on the home page.
- Close the transaction on superseded appeal rejection.

Frontend production build passed. Backend syntax checks passed for all controllers changed in this audit.

## E. Production deployment verification (2026-12-20)

Commit `ee366df` was pushed to `origin/main`. Vercel production deployment `dpl_EqByRNK5cwn245ZhsJXrmorB12Qh` reached READY and was aliased to `https://university-tech-festival-ten.vercel.app`. HTTP smoke checks on the alias returned: `/` 200, `/api/events` 200, `/api/festival` 200, `/api/cancellations/public` 200, `/api/venues` 401 without authentication. These checks verify availability and the protected route response; they do not constitute full end-to-end UI or role-flow coverage.

## F. Follow-up coverage and production fixture correction (2026-12-20)

The production fixture was expanded through the deployed application APIs and then reset as authorized to meet the seven-day clock lead requirement. Seven published events remain with four Competitions, three Workshops, and all three states. The Admin clock is 2027-01-07 12:00 UTC and first festival date is 2027-01-15 in Asia/Karachi, a lead of 7.29 days. The database has 2 Organizers and 3 Judges. A third demonstration judge was created through the Admin endpoint and its Judge login returned 200. The previous withdrawn entry and all original records were preserved.

Live runtime checks completed:

- Demo Admin, Organizer, Participant and Judge accounts returned 200 from sign-in; the newly created third Judge also returned 200.
- Unauthenticated and invalid-token venue requests returned 401. Participant and Judge requests to the Admin user list returned 403; Organizer request to Admin role totals returned 403; Admin role totals returned 200. Participant and Judge event-creation requests returned 403.
- Event catalog search accepted trimmed mixed-case text (6 results); format filters returned 3 Workshops and 4 Competitions; state filters returned 3 Closed, 2 Open and 2 Upcoming; totalCount was 7; pagination returned 6 then 1. Catalog event records included code, title, format, fee, closing time and registration state.
- Isolated regression evidence remains in Section C; its 2 tests passed and included scheduling conflicts/concurrency, cancellation, and refund settlement scenarios.

The current prompt-derived matrix contains 401 individual requirement rows. Updated PASS/FAIL/PARTIAL/BLOCKED/NOT TESTED totals are recorded in Section G and in requirement-traceability.md. Strict verified completion uses PASS rows divided by all 401 requirements.

The locked festival clock requirement was resolved after the owner authorized resetting the live fixture. The reset was recorded in AuditTrail and verified through the production festival and event APIs; see Section G.

The deployment smoke test verified HTTPS and selected public APIs. No real-browser fresh-session, mobile viewport, visual, or all-pages workflow test was run; those requirements remain NOT TESTED.

## G. Authorized festival fixture reset and final totals (2026-12-20)

The owner authorized resetting the locked festival date/clock and restaging event windows. A MongoDB transaction updated the existing Festival record, rescheduled the seven published events, and wrote `FestivalFixtureReset` plus per-event reschedule audit records. No registrations, teams, invitations, or payment records were deleted; the existing withdrawn entry remains. The draft event was left unchanged.

Production API verification returned firstDate `2027-01-15`, festivalClock `2027-01-07T12:00:00.000Z`, timezone `Asia/Karachi`, and datesLocked `true`. The clock is 7.2917 days before the first festival instant. The seven published events classify as 3 Closed, 2 Open, 2 Upcoming, with 3 Workshops and 4 Competitions; an Open event exists in each format.

Final prompt-derived requirement matrix totals: 401 total, 62 PASS, 0 FAIL, 0 PARTIAL, 0 BLOCKED, 339 NOT TESTED. Strict verified completion is 62 / 401 = 15.5%. The remaining requirements are untested; this does not establish full assignment compliance. Fresh-browser, mobile viewport, visual page checks, many Task 2 flows, and Task 3 attendance/judging/results/appeals remain outside the executed runtime coverage.
