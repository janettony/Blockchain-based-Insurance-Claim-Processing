;; Blockchain-based Insurance Claim Processing Smart Contract
;; Transparent, automated, and efficient insurance claim management

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u300))
(define-constant ERR-POLICY-NOT-FOUND (err u301))
(define-constant ERR-CLAIM-NOT-FOUND (err u302))
(define-constant ERR-ALREADY-EXISTS (err u303))
(define-constant ERR-INVALID-STATUS (err u304))
(define-constant ERR-POLICY-EXPIRED (err u305))
(define-constant ERR-POLICY-NOT-ACTIVE (err u306))
(define-constant ERR-INSUFFICIENT-COVERAGE (err u307))
(define-constant ERR-CLAIM-ALREADY-SETTLED (err u308))
(define-constant ERR-INVALID-AMOUNT (err u309))
(define-constant ERR-INSURER-NOT-FOUND (err u310))
(define-constant ERR-INVALID-CLAIM-TYPE (err u311))
(define-constant ERR-DUPLICATE-APPROVAL (err u312))

;; Contract owner
(define-constant CONTRACT-OWNER tx-sender)

;; Policy type constants
(define-constant POLICY-HEALTH u1)
(define-constant POLICY-AUTO u2)
(define-constant POLICY-HOME u3)
(define-constant POLICY-LIFE u4)
(define-constant POLICY-TRAVEL u5)

;; Claim status constants
(define-constant STATUS-SUBMITTED u1)
(define-constant STATUS-UNDER-REVIEW u2)
(define-constant STATUS-APPROVED u3)
(define-constant STATUS-REJECTED u4)
(define-constant STATUS-SETTLED u5)
(define-constant STATUS-CANCELLED u6)

;; Claim type constants
(define-constant CLAIM-MEDICAL u1)
(define-constant CLAIM-ACCIDENT u2)
(define-constant CLAIM-DAMAGE u3)
(define-constant CLAIM-THEFT u4)
(define-constant CLAIM-NATURAL-DISASTER u5)
(define-constant CLAIM-OTHER u6)

;; Data structures

;; Insurance company registry
(define-map insurers
    principal
    {
        name: (string-ascii 100),
        license-number: (string-ascii 50),
        total-policies: uint,
        total-claims-paid: uint,
        registration-time: uint,
        is-active: bool
    }
)

;; Policy holders
(define-map policy-holders
    principal
    {
        name: (string-ascii 100),
        contact: (string-ascii 100),
        registration-time: uint,
        total-policies: uint
    }
)

;; Insurance policies
(define-map policies
    {holder: principal, policy-id: (string-ascii 64)}
    {
        insurer: principal,
        policy-type: uint,
        coverage-amount: uint,
        premium-amount: uint,
        start-date: uint,
        end-date: uint,
        is-active: bool,
        created-time: uint
    }
)

;; Insurance claims
(define-map claims
    (string-ascii 64) ;; claim-id
    {
        policy-holder: principal,
        policy-id: (string-ascii 64),
        insurer: principal,
        claim-type: uint,
        claim-amount: uint,
        approved-amount: uint,
        description: (string-ascii 300),
        evidence-hash: (string-ascii 64),
        incident-date: uint,
        submission-date: uint,
        status: uint,
        reviewer: (optional principal),
        review-notes: (string-ascii 200)
    }
)

;; Claim approvals (multi-signature support)
(define-map claim-approvals
    {claim-id: (string-ascii 64), approver: principal}
    {
        approved: bool,
        approval-time: uint,
        comments: (string-ascii 200)
    }
)

;; Approval counter
(define-map approval-count
    (string-ascii 64)
    uint
)

;; Payment records
(define-map payments
    (string-ascii 64) ;; claim-id
    {
        amount: uint,
        payment-date: uint,
        transaction-hash: (string-ascii 64),
        paid-by: principal
    }
)

;; Premium payment tracking
(define-map premium-payments
    {holder: principal, policy-id: (string-ascii 64), sequence: uint}
    {
        amount: uint,
        payment-date: uint,
        period-start: uint,
        period-end: uint
    }
)

;; Premium payment counter
(define-map premium-counter
    {holder: principal, policy-id: (string-ascii 64)}
    uint
)

;; Claim history counter
(define-map claim-counter
    principal
    uint
)

;; Fraud detection flags
(define-map fraud-flags
    (string-ascii 64) ;; claim-id
    {
        flagged: bool,
        flag-reason: (string-ascii 200),
        flagged-by: principal,
        flag-time: uint
    }
)

;; Read-only functions

(define-read-only (get-insurer (insurer principal))
    (map-get? insurers insurer)
)

(define-read-only (get-policy-holder (holder principal))
    (map-get? policy-holders holder)
)

(define-read-only (get-policy (holder principal) (policy-id (string-ascii 64)))
    (map-get? policies {holder: holder, policy-id: policy-id})
)

(define-read-only (get-claim (claim-id (string-ascii 64)))
    (map-get? claims claim-id)
)

(define-read-only (get-payment (claim-id (string-ascii 64)))
    (map-get? payments claim-id)
)

(define-read-only (get-claim-approval (claim-id (string-ascii 64)) (approver principal))
    (map-get? claim-approvals {claim-id: claim-id, approver: approver})
)

(define-read-only (get-approval-count (claim-id (string-ascii 64)))
    (default-to u0 (map-get? approval-count claim-id))
)

(define-read-only (get-fraud-flag (claim-id (string-ascii 64)))
    (map-get? fraud-flags claim-id)
)

(define-read-only (get-premium-payment (holder principal) (policy-id (string-ascii 64)) (sequence uint))
    (map-get? premium-payments {holder: holder, policy-id: policy-id, sequence: sequence})
)

(define-read-only (get-total-claims (holder principal))
    (default-to u0 (map-get? claim-counter holder))
)

(define-read-only (is-policy-active (holder principal) (policy-id (string-ascii 64)) (current-time uint))
    (match (map-get? policies {holder: holder, policy-id: policy-id})
        policy (ok (and 
            (get is-active policy)
            (>= current-time (get start-date policy))
            (<= current-time (get end-date policy))))
        (err ERR-POLICY-NOT-FOUND)
    )
)

;; Public functions

;; Register insurance company
(define-public (register-insurer
    (insurer principal)
    (name (string-ascii 100))
    (license-number (string-ascii 50))
    (registration-time uint))
    (begin
        (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)
        (asserts! (is-none (map-get? insurers insurer)) ERR-ALREADY-EXISTS)
        (ok (map-set insurers insurer {
            name: name,
            license-number: license-number,
            total-policies: u0,
            total-claims-paid: u0,
            registration-time: registration-time,
            is-active: true
        }))
    )
)

;; Deactivate insurer
(define-public (deactivate-insurer (insurer principal))
    (let
        (
            (insurer-data (unwrap! (map-get? insurers insurer) ERR-INSURER-NOT-FOUND))
        )
        (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)
        (ok (map-set insurers insurer (merge insurer-data {is-active: false})))
    )
)

;; Register policy holder
(define-public (register-policy-holder
    (name (string-ascii 100))
    (contact (string-ascii 100))
    (registration-time uint))
    (begin
        (asserts! (is-none (map-get? policy-holders tx-sender)) ERR-ALREADY-EXISTS)
        (ok (map-set policy-holders tx-sender {
            name: name,
            contact: contact,
            registration-time: registration-time,
            total-policies: u0
        }))
    )
)

;; Create insurance policy
(define-public (create-policy
    (holder principal)
    (policy-id (string-ascii 64))
    (policy-type uint)
    (coverage-amount uint)
    (premium-amount uint)
    (start-date uint)
    (end-date uint)
    (created-time uint))
    (let
        (
            (insurer-data (unwrap! (map-get? insurers tx-sender) ERR-INSURER-NOT-FOUND))
            (holder-data (unwrap! (map-get? policy-holders holder) ERR-POLICY-NOT-FOUND))
        )
        (asserts! (get is-active insurer-data) ERR-NOT-AUTHORIZED)
        (asserts! (is-none (map-get? policies {holder: holder, policy-id: policy-id})) ERR-ALREADY-EXISTS)
        (asserts! (and (>= policy-type POLICY-HEALTH) (<= policy-type POLICY-TRAVEL)) ERR-INVALID-STATUS)
        (asserts! (> coverage-amount u0) ERR-INVALID-AMOUNT)
        (asserts! (< start-date end-date) ERR-INVALID-STATUS)
        
        ;; Create policy
        (map-set policies {holder: holder, policy-id: policy-id} {
            insurer: tx-sender,
            policy-type: policy-type,
            coverage-amount: coverage-amount,
            premium-amount: premium-amount,
            start-date: start-date,
            end-date: end-date,
            is-active: true,
            created-time: created-time
        })
        
        ;; Update counters
        (map-set insurers tx-sender 
            (merge insurer-data {total-policies: (+ (get total-policies insurer-data) u1)}))
        (map-set policy-holders holder
            (merge holder-data {total-policies: (+ (get total-policies holder-data) u1)}))
        
        (ok true)
    )
)

;; Cancel policy
(define-public (cancel-policy (policy-id (string-ascii 64)))
    (let
        (
            (policy-data (unwrap! (map-get? policies {holder: tx-sender, policy-id: policy-id}) 
                                 ERR-POLICY-NOT-FOUND))
        )
        (ok (map-set policies {holder: tx-sender, policy-id: policy-id}
            (merge policy-data {is-active: false})))
    )
)

;; Submit insurance claim
(define-public (submit-claim
    (claim-id (string-ascii 64))
    (policy-id (string-ascii 64))
    (claim-type uint)
    (claim-amount uint)
    (description (string-ascii 300))
    (evidence-hash (string-ascii 64))
    (incident-date uint)
    (submission-date uint))
    (let
        (
            (policy-data (unwrap! (map-get? policies {holder: tx-sender, policy-id: policy-id}) 
                                 ERR-POLICY-NOT-FOUND))
            (current-count (default-to u0 (map-get? claim-counter tx-sender)))
        )
        (asserts! (get is-active policy-data) ERR-POLICY-NOT-ACTIVE)
        (asserts! (<= submission-date (get end-date policy-data)) ERR-POLICY-EXPIRED)
        (asserts! (is-none (map-get? claims claim-id)) ERR-ALREADY-EXISTS)
        (asserts! (and (>= claim-type CLAIM-MEDICAL) (<= claim-type CLAIM-OTHER)) ERR-INVALID-CLAIM-TYPE)
        (asserts! (> claim-amount u0) ERR-INVALID-AMOUNT)
        (asserts! (<= claim-amount (get coverage-amount policy-data)) ERR-INSUFFICIENT-COVERAGE)
        
        ;; Create claim
        (map-set claims claim-id {
            policy-holder: tx-sender,
            policy-id: policy-id,
            insurer: (get insurer policy-data),
            claim-type: claim-type,
            claim-amount: claim-amount,
            approved-amount: u0,
            description: description,
            evidence-hash: evidence-hash,
            incident-date: incident-date,
            submission-date: submission-date,
            status: STATUS-SUBMITTED,
            reviewer: none,
            review-notes: ""
        })
        
        ;; Update claim counter
        (map-set claim-counter tx-sender (+ current-count u1))
        
        (ok true)
    )
)

;; Review claim (by insurer)
(define-public (review-claim
    (claim-id (string-ascii 64))
    (new-status uint)
    (approved-amount uint)
    (review-notes (string-ascii 200)))
    (let
        (
            (claim-data (unwrap! (map-get? claims claim-id) ERR-CLAIM-NOT-FOUND))
            (insurer-data (unwrap! (map-get? insurers tx-sender) ERR-INSURER-NOT-FOUND))
        )
        (asserts! (is-eq tx-sender (get insurer claim-data)) ERR-NOT-AUTHORIZED)
        (asserts! (get is-active insurer-data) ERR-NOT-AUTHORIZED)
        (asserts! (and (>= new-status STATUS-UNDER-REVIEW) (<= new-status STATUS-CANCELLED)) 
                  ERR-INVALID-STATUS)
        (asserts! (not (is-eq (get status claim-data) STATUS-SETTLED)) ERR-CLAIM-ALREADY-SETTLED)
        
        ;; Update claim
        (ok (map-set claims claim-id (merge claim-data {
            status: new-status,
            approved-amount: approved-amount,
            reviewer: (some tx-sender),
            review-notes: review-notes
        })))
    )
)

;; Approve claim (multi-signature support)
(define-public (approve-claim
    (claim-id (string-ascii 64))
    (comments (string-ascii 200))
    (approval-time uint))
    (let
        (
            (claim-data (unwrap! (map-get? claims claim-id) ERR-CLAIM-NOT-FOUND))
            (insurer-data (unwrap! (map-get? insurers tx-sender) ERR-INSURER-NOT-FOUND))
            (current-approvals (default-to u0 (map-get? approval-count claim-id)))
        )
        (asserts! (get is-active insurer-data) ERR-NOT-AUTHORIZED)
        (asserts! (is-none (map-get? claim-approvals {claim-id: claim-id, approver: tx-sender})) 
                  ERR-DUPLICATE-APPROVAL)
        
        ;; Record approval
        (map-set claim-approvals {claim-id: claim-id, approver: tx-sender} {
            approved: true,
            approval-time: approval-time,
            comments: comments
        })
        
        ;; Update approval count
        (map-set approval-count claim-id (+ current-approvals u1))
        
        (ok (+ current-approvals u1))
    )
)

;; Process payment for approved claim
(define-public (process-payment
    (claim-id (string-ascii 64))
    (transaction-hash (string-ascii 64))
    (payment-date uint))
    (let
        (
            (claim-data (unwrap! (map-get? claims claim-id) ERR-CLAIM-NOT-FOUND))
            (insurer-data (unwrap! (map-get? insurers tx-sender) ERR-INSURER-NOT-FOUND))
        )
        (asserts! (is-eq tx-sender (get insurer claim-data)) ERR-NOT-AUTHORIZED)
        (asserts! (is-eq (get status claim-data) STATUS-APPROVED) ERR-INVALID-STATUS)
        (asserts! (get is-active insurer-data) ERR-NOT-AUTHORIZED)
        (asserts! (is-none (map-get? payments claim-id)) ERR-ALREADY-EXISTS)
        
        ;; Record payment
        (map-set payments claim-id {
            amount: (get approved-amount claim-data),
            payment-date: payment-date,
            transaction-hash: transaction-hash,
            paid-by: tx-sender
        })
        
        ;; Update claim status to settled
        (map-set claims claim-id (merge claim-data {status: STATUS-SETTLED}))
        
        ;; Update insurer stats
        (map-set insurers tx-sender 
            (merge insurer-data {
                total-claims-paid: (+ (get total-claims-paid insurer-data) 
                                     (get approved-amount claim-data))
            }))
        
        (ok true)
    )
)

;; Record premium payment
(define-public (record-premium-payment
    (policy-id (string-ascii 64))
    (amount uint)
    (payment-date uint)
    (period-start uint)
    (period-end uint))
    (let
        (
            (policy-data (unwrap! (map-get? policies {holder: tx-sender, policy-id: policy-id}) 
                                 ERR-POLICY-NOT-FOUND))
            (current-count (default-to u0 (map-get? premium-counter {holder: tx-sender, policy-id: policy-id})))
        )
        (asserts! (get is-active policy-data) ERR-POLICY-NOT-ACTIVE)
        (asserts! (>= amount (get premium-amount policy-data)) ERR-INVALID-AMOUNT)
        
        ;; Record payment
        (map-set premium-payments {holder: tx-sender, policy-id: policy-id, sequence: current-count} {
            amount: amount,
            payment-date: payment-date,
            period-start: period-start,
            period-end: period-end
        })
        
        ;; Update counter
        (map-set premium-counter {holder: tx-sender, policy-id: policy-id} (+ current-count u1))
        
        (ok current-count)
    )
)

;; Flag claim for fraud investigation
(define-public (flag-fraud
    (claim-id (string-ascii 64))
    (reason (string-ascii 200))
    (flag-time uint))
    (let
        (
            (claim-data (unwrap! (map-get? claims claim-id) ERR-CLAIM-NOT-FOUND))
            (insurer-data (unwrap! (map-get? insurers tx-sender) ERR-INSURER-NOT-FOUND))
        )
        (asserts! (is-eq tx-sender (get insurer claim-data)) ERR-NOT-AUTHORIZED)
        (asserts! (get is-active insurer-data) ERR-NOT-AUTHORIZED)
        
        (ok (map-set fraud-flags claim-id {
            flagged: true,
            flag-reason: reason,
            flagged-by: tx-sender,
            flag-time: flag-time
        }))
    )
)

;; Clear fraud flag
(define-public (clear-fraud-flag (claim-id (string-ascii 64)))
    (let
        (
            (fraud-data (unwrap! (map-get? fraud-flags claim-id) ERR-CLAIM-NOT-FOUND))
        )
        (asserts! (or (is-eq tx-sender CONTRACT-OWNER) 
                      (is-eq tx-sender (get flagged-by fraud-data))) 
                  ERR-NOT-AUTHORIZED)
        
        (ok (map-set fraud-flags claim-id (merge fraud-data {flagged: false})))
    )
)

;; Get claim details with payment info
(define-read-only (get-claim-full-details (claim-id (string-ascii 64)))
    (let
        (
            (claim-data (map-get? claims claim-id))
            (payment-data (map-get? payments claim-id))
            (fraud-data (map-get? fraud-flags claim-id))
        )
        (ok {
            claim: claim-data,
            payment: payment-data,
            fraud-flag: fraud-data,
            approvals: (default-to u0 (map-get? approval-count claim-id))
        })
    )
)

;; Get policy holder statistics
(define-read-only (get-holder-stats (holder principal))
    (let
        (
            (holder-data (map-get? policy-holders holder))
        )
        (ok {
            holder-info: holder-data,
            total-claims: (default-to u0 (map-get? claim-counter holder))
        })
    )
)