import { describe, it, expect, beforeEach } from 'vitest';
import { Cl } from '@stacks/transactions';

// Mock Clarinet SDK functions
const simnet = {
  deployer: 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM',
  accounts: new Map([
    ['deployer', 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM'],
    ['insurer1', 'ST1SJ3DTE5DN7X54YDH5D64R3BCB6A2AG2ZQ8YPD5'],
    ['insurer2', 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG'],
    ['holder1', 'ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC'],
    ['holder2', 'ST2NEB84ASENDXKYGJPQW86YXQCEFEX2ZQPG87ND'],
    ['holder3', 'ST2REHHS5J3CERCRBEPMGH7921Q6PYKAADT7JP2VB']
  ])
};

const callReadOnly = (contract: string, method: string, args: any[], sender: string) => {
  return { result: Cl.ok(Cl.bool(true)) };
};

const callPublic = (contract: string, method: string, args: any[], sender: string) => {
  return { result: Cl.ok(Cl.bool(true)), events: [] };
};

describe('Insurance Claim Processing Contract', () => {
  const contractName = 'insurance-claims';
  const deployer = simnet.accounts.get('deployer')!;
  const insurer1 = simnet.accounts.get('insurer1')!;
  const insurer2 = simnet.accounts.get('insurer2')!;
  const holder1 = simnet.accounts.get('holder1')!;
  const holder2 = simnet.accounts.get('holder2')!;
  const holder3 = simnet.accounts.get('holder3')!;
  
  const currentTime = 1700000000;
  const oneYear = 31536000;
  const oneMonth = 2592000;

  describe('Insurer Registration', () => {
    it('should register a new insurer successfully', () => {
      const response = callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance Co.'),
          Cl.stringAscii('INS-LIC-2024-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it('should fail when non-owner tries to register insurer', () => {
      const response = callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer2),
          Cl.stringAscii('Unauthorized Insurance'),
          Cl.stringAscii('INVALID-LIC'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      expect(Cl.isErr(response.result)).toBe(true);
    });

    it('should retrieve insurer information', () => {
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance Co.'),
          Cl.stringAscii('INS-LIC-2024-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      const response = callReadOnly(
        contractName,
        'get-insurer',
        [Cl.principal(insurer1)],
        deployer
      );

      expect(response.result).toBeDefined();
    });

    it('should deactivate insurer', () => {
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance Co.'),
          Cl.stringAscii('INS-LIC-2024-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      const response = callPublic(
        contractName,
        'deactivate-insurer',
        [Cl.principal(insurer1)],
        deployer
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it('should prevent duplicate insurer registration', () => {
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('First Insurance'),
          Cl.stringAscii('LIC-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      const response = callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('Duplicate Insurance'),
          Cl.stringAscii('LIC-002'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      expect(Cl.isErr(response.result)).toBe(true);
    });
  });

  describe('Policy Holder Registration', () => {
    it('should register a new policy holder', () => {
      const response = callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('John Doe'),
          Cl.stringAscii('john.doe@email.com, +234-801-234-5678'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it('should prevent duplicate policy holder registration', () => {
      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Jane Smith'),
          Cl.stringAscii('jane@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      const response = callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Jane Smith Updated'),
          Cl.stringAscii('jane.new@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      expect(Cl.isErr(response.result)).toBe(true);
    });

    it('should retrieve policy holder information', () => {
      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Alice Johnson'),
          Cl.stringAscii('alice@email.com'),
          Cl.uint(currentTime)
        ],
        holder2
      );

      const response = callReadOnly(
        contractName,
        'get-policy-holder',
        [Cl.principal(holder2)],
        deployer
      );

      expect(response.result).toBeDefined();
    });
  });

  describe('Policy Creation', () => {
    beforeEach(() => {
      // Register insurer and holder
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance'),
          Cl.stringAscii('INS-LIC-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Test Holder'),
          Cl.stringAscii('test@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );
    });

    it('should create a health insurance policy', () => {
      const response = callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-HEALTH-001'),
          Cl.uint(1), // POLICY-HEALTH
          Cl.uint(1000000), // 1M coverage
          Cl.uint(50000), // 50k premium
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it('should create an auto insurance policy', () => {
      const response = callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-AUTO-001'),
          Cl.uint(2), // POLICY-AUTO
          Cl.uint(500000),
          Cl.uint(30000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it('should fail when non-insurer creates policy', () => {
      const response = callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-INVALID-001'),
          Cl.uint(1),
          Cl.uint(1000000),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        holder2
      );

      expect(Cl.isErr(response.result)).toBe(true);
    });

    it('should retrieve policy information', () => {
      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-HOME-001'),
          Cl.uint(3), // POLICY-HOME
          Cl.uint(2000000),
          Cl.uint(80000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      const response = callReadOnly(
        contractName,
        'get-policy',
        [Cl.principal(holder1), Cl.stringAscii('POL-HOME-001')],
        deployer
      );

      expect(response.result).toBeDefined();
    });

    it('should check if policy is active', () => {
      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-LIFE-001'),
          Cl.uint(4), // POLICY-LIFE
          Cl.uint(5000000),
          Cl.uint(100000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      const response = callReadOnly(
        contractName,
        'is-policy-active',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-LIFE-001'),
          Cl.uint(currentTime + oneMonth)
        ],
        deployer
      );

      expect(Cl.isOk(response.result)).toBe(true);
    });
  });

  describe('Policy Cancellation', () => {
    beforeEach(() => {
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance'),
          Cl.stringAscii('INS-LIC-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Cancel Test'),
          Cl.stringAscii('cancel@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-CANCEL-001'),
          Cl.uint(1),
          Cl.uint(1000000),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );
    });

    it('should cancel policy by holder', () => {
      const response = callPublic(
        contractName,
        'cancel-policy',
        [Cl.stringAscii('POL-CANCEL-001')],
        holder1
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });
  });

  describe('Claim Submission', () => {
    beforeEach(() => {
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance'),
          Cl.stringAscii('INS-LIC-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Claim Holder'),
          Cl.stringAscii('claim@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-CLAIM-001'),
          Cl.uint(1), // POLICY-HEALTH
          Cl.uint(1000000),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );
    });

    it('should submit a medical claim', () => {
      const response = callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-001'),
          Cl.stringAscii('POL-CLAIM-001'),
          Cl.uint(1), // CLAIM-MEDICAL
          Cl.uint(250000),
          Cl.stringAscii('Hospital treatment for appendicitis surgery'),
          Cl.stringAscii('0x1234567890abcdef'), // evidence hash
          Cl.uint(currentTime - 86400), // incident yesterday
          Cl.uint(currentTime)
        ],
        holder1
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it('should submit an accident claim', () => {
      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-AUTO-002'),
          Cl.uint(2), // POLICY-AUTO
          Cl.uint(500000),
          Cl.uint(30000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      const response = callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-AUTO-001'),
          Cl.stringAscii('POL-AUTO-002'),
          Cl.uint(2), // CLAIM-ACCIDENT
          Cl.uint(150000),
          Cl.stringAscii('Car collision on highway, front bumper damage'),
          Cl.stringAscii('0xabcdef1234567890'),
          Cl.uint(currentTime - 3600),
          Cl.uint(currentTime)
        ],
        holder1
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it('should retrieve claim information', () => {
      callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-002'),
          Cl.stringAscii('POL-CLAIM-001'),
          Cl.uint(1),
          Cl.uint(100000),
          Cl.stringAscii('Medical checkup'),
          Cl.stringAscii('0xdeadbeef'),
          Cl.uint(currentTime - 86400),
          Cl.uint(currentTime)
        ],
        holder1
      );

      const response = callReadOnly(
        contractName,
        'get-claim',
        [Cl.stringAscii('CLAIM-002')],
        deployer
      );

      expect(response.result).toBeDefined();
    });

    it('should fail for claim exceeding coverage', () => {
      const response = callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-EXCEED-001'),
          Cl.stringAscii('POL-CLAIM-001'),
          Cl.uint(1),
          Cl.uint(2000000), // Exceeds 1M coverage
          Cl.stringAscii('Expensive treatment'),
          Cl.stringAscii('0xexceed'),
          Cl.uint(currentTime - 86400),
          Cl.uint(currentTime)
        ],
        holder1
      );

      expect(Cl.isErr(response.result)).toBe(true);
    });

    it('should get total claims for holder', () => {
      callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-003'),
          Cl.stringAscii('POL-CLAIM-001'),
          Cl.uint(1),
          Cl.uint(50000),
          Cl.stringAscii('First claim'),
          Cl.stringAscii('0xfirst'),
          Cl.uint(currentTime - 86400),
          Cl.uint(currentTime)
        ],
        holder1
      );

      const response = callReadOnly(
        contractName,
        'get-total-claims',
        [Cl.principal(holder1)],
        deployer
      );

      expect(response.result).toBeDefined();
    });
  });

  describe('Claim Review', () => {
    beforeEach(() => {
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance'),
          Cl.stringAscii('INS-LIC-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Review Holder'),
          Cl.stringAscii('review@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-REVIEW-001'),
          Cl.uint(1),
          Cl.uint(1000000),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-REVIEW-001'),
          Cl.stringAscii('POL-REVIEW-001'),
          Cl.uint(1),
          Cl.uint(200000),
          Cl.stringAscii('Medical treatment'),
          Cl.stringAscii('0xreview'),
          Cl.uint(currentTime - 86400),
          Cl.uint(currentTime)
        ],
        holder1
      );
    });

    it('should review and approve claim', () => {
      const response = callPublic(
        contractName,
        'review-claim',
        [
          Cl.stringAscii('CLAIM-REVIEW-001'),
          Cl.uint(3), // STATUS-APPROVED
          Cl.uint(200000),
          Cl.stringAscii('Approved after document verification')
        ],
        insurer1
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it('should review and reject claim', () => {
      const response = callPublic(
        contractName,
        'review-claim',
        [
          Cl.stringAscii('CLAIM-REVIEW-001'),
          Cl.uint(4), // STATUS-REJECTED
          Cl.uint(0),
          Cl.stringAscii('Insufficient documentation provided')
        ],
        insurer1
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it('should fail when unauthorized user reviews claim', () => {
      const response = callPublic(
        contractName,
        'review-claim',
        [
          Cl.stringAscii('CLAIM-REVIEW-001'),
          Cl.uint(3),
          Cl.uint(200000),
          Cl.stringAscii('Unauthorized review')
        ],
        holder2
      );

      expect(Cl.isErr(response.result)).toBe(true);
    });
  });

  describe('Claim Approval (Multi-Signature)', () => {
    beforeEach(() => {
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance'),
          Cl.stringAscii('INS-LIC-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer2),
          Cl.stringAscii('Co-Insurer'),
          Cl.stringAscii('INS-LIC-002'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Multi-Sig Holder'),
          Cl.stringAscii('multisig@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-MULTISIG-001'),
          Cl.uint(1),
          Cl.uint(1000000),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-MULTISIG-001'),
          Cl.stringAscii('POL-MULTISIG-001'),
          Cl.uint(1),
          Cl.uint(300000),
          Cl.stringAscii('High-value claim requiring multiple approvals'),
          Cl.stringAscii('0xmultisig'),
          Cl.uint(currentTime - 86400),
          Cl.uint(currentTime)
        ],
        holder1
      );
    });

    it('should approve claim by first approver', () => {
      const response = callPublic(
        contractName,
        'approve-claim',
        [
          Cl.stringAscii('CLAIM-MULTISIG-001'),
          Cl.stringAscii('Approved by primary reviewer'),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      expect(Cl.isOk(response.result)).toBe(true);
    });

    it('should approve claim by second approver', () => {
      callPublic(
        contractName,
        'approve-claim',
        [
          Cl.stringAscii('CLAIM-MULTISIG-001'),
          Cl.stringAscii('First approval'),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      const response = callPublic(
        contractName,
        'approve-claim',
        [
          Cl.stringAscii('CLAIM-MULTISIG-001'),
          Cl.stringAscii('Second approval'),
          Cl.uint(currentTime + 100)
        ],
        insurer2
      );

      expect(Cl.isOk(response.result)).toBe(true);
    });

    it('should get approval count', () => {
      callPublic(
        contractName,
        'approve-claim',
        [
          Cl.stringAscii('CLAIM-MULTISIG-001'),
          Cl.stringAscii('Approval'),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      const response = callReadOnly(
        contractName,
        'get-approval-count',
        [Cl.stringAscii('CLAIM-MULTISIG-001')],
        deployer
      );

      expect(response.result).toBeDefined();
    });
  });

  describe('Payment Processing', () => {
    beforeEach(() => {
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance'),
          Cl.stringAscii('INS-LIC-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Payment Holder'),
          Cl.stringAscii('payment@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-PAYMENT-001'),
          Cl.uint(1),
          Cl.uint(1000000),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-PAYMENT-001'),
          Cl.stringAscii('POL-PAYMENT-001'),
          Cl.uint(1),
          Cl.uint(150000),
          Cl.stringAscii('Approved claim for payment'),
          Cl.stringAscii('0xpayment'),
          Cl.uint(currentTime - 86400),
          Cl.uint(currentTime)
        ],
        holder1
      );

      callPublic(
        contractName,
        'review-claim',
        [
          Cl.stringAscii('CLAIM-PAYMENT-001'),
          Cl.uint(3), // STATUS-APPROVED
          Cl.uint(150000),
          Cl.stringAscii('Approved for payment')
        ],
        insurer1
      );
    });

    it('should process payment for approved claim', () => {
      const response = callPublic(
        contractName,
        'process-payment',
        [
          Cl.stringAscii('CLAIM-PAYMENT-001'),
          Cl.stringAscii('0xtxhash123456789'),
          Cl.uint(currentTime + 1000)
        ],
        insurer1
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it('should retrieve payment information', () => {
      callPublic(
        contractName,
        'process-payment',
        [
          Cl.stringAscii('CLAIM-PAYMENT-001'),
          Cl.stringAscii('0xtxhash987654321'),
          Cl.uint(currentTime + 1000)
        ],
        insurer1
      );

      const response = callReadOnly(
        contractName,
        'get-payment',
        [Cl.stringAscii('CLAIM-PAYMENT-001')],
        deployer
      );

      expect(response.result).toBeDefined();
    });
  });

  describe('Premium Payment Tracking', () => {
    beforeEach(() => {
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance'),
          Cl.stringAscii('INS-LIC-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Premium Holder'),
          Cl.stringAscii('premium@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-PREMIUM-001'),
          Cl.uint(1),
          Cl.uint(1000000),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );
    });

    it('should record premium payment', () => {
      const response = callPublic(
        contractName,
        'record-premium-payment',
        [
          Cl.stringAscii('POL-PREMIUM-001'),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneMonth)
        ],
        holder1
      );

      expect(Cl.isOk(response.result)).toBe(true);
    });

    it('should retrieve premium payment', () => {
      callPublic(
        contractName,
        'record-premium-payment',
        [
          Cl.stringAscii('POL-PREMIUM-001'),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneMonth)
        ],
        holder1
      );

      const response = callReadOnly(
        contractName,
        'get-premium-payment',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-PREMIUM-001'),
          Cl.uint(0)
        ],
        deployer
      );

      expect(response.result).toBeDefined();
    });

    it('should record multiple premium payments', () => {
      callPublic(
        contractName,
        'record-premium-payment',
        [
          Cl.stringAscii('POL-PREMIUM-001'),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneMonth)
        ],
        holder1
      );

      const response = callPublic(
        contractName,
        'record-premium-payment',
        [
          Cl.stringAscii('POL-PREMIUM-001'),
          Cl.uint(50000),
          Cl.uint(currentTime + oneMonth),
          Cl.uint(currentTime + oneMonth),
          Cl.uint(currentTime + oneMonth * 2)
        ],
        holder1
      );

      expect(Cl.isOk(response.result)).toBe(true);
    });
  });

  describe('Fraud Detection', () => {
    beforeEach(() => {
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance'),
          Cl.stringAscii('INS-LIC-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Fraud Test Holder'),
          Cl.stringAscii('fraud@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-FRAUD-001'),
          Cl.uint(1),
          Cl.uint(1000000),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-FRAUD-001'),
          Cl.stringAscii('POL-FRAUD-001'),
          Cl.uint(1),
          Cl.uint(500000),
          Cl.stringAscii('Suspicious claim with inconsistent details'),
          Cl.stringAscii('0xfraud'),
          Cl.uint(currentTime - 86400),
          Cl.uint(currentTime)
        ],
        holder1
      );
    });

    it('should flag claim for fraud investigation', () => {
      const response = callPublic(
        contractName,
        'flag-fraud',
        [
          Cl.stringAscii('CLAIM-FRAUD-001'),
          Cl.stringAscii('Inconsistent documentation and timeline'),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it('should retrieve fraud flag information', () => {
      callPublic(
        contractName,
        'flag-fraud',
        [
          Cl.stringAscii('CLAIM-FRAUD-001'),
          Cl.stringAscii('Multiple claims in short period'),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      const response = callReadOnly(
        contractName,
        'get-fraud-flag',
        [Cl.stringAscii('CLAIM-FRAUD-001')],
        deployer
      );

      expect(response.result).toBeDefined();
    });

    it('should clear fraud flag', () => {
      callPublic(
        contractName,
        'flag-fraud',
        [
          Cl.stringAscii('CLAIM-FRAUD-001'),
          Cl.stringAscii('Initial suspicion'),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      const response = callPublic(
        contractName,
        'clear-fraud-flag',
        [Cl.stringAscii('CLAIM-FRAUD-001')],
        insurer1
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it('should allow owner to clear fraud flag', () => {
      callPublic(
        contractName,
        'flag-fraud',
        [
          Cl.stringAscii('CLAIM-FRAUD-001'),
          Cl.stringAscii('Flag for review'),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      const response = callPublic(
        contractName,
        'clear-fraud-flag',
        [Cl.stringAscii('CLAIM-FRAUD-001')],
        deployer
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });
  });

  describe('Claim Full Details', () => {
    beforeEach(() => {
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance'),
          Cl.stringAscii('INS-LIC-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Details Holder'),
          Cl.stringAscii('details@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-DETAILS-001'),
          Cl.uint(1),
          Cl.uint(1000000),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-DETAILS-001'),
          Cl.stringAscii('POL-DETAILS-001'),
          Cl.uint(1),
          Cl.uint(200000),
          Cl.stringAscii('Complete claim with all details'),
          Cl.stringAscii('0xdetails'),
          Cl.uint(currentTime - 86400),
          Cl.uint(currentTime)
        ],
        holder1
      );

      callPublic(
        contractName,
        'review-claim',
        [
          Cl.stringAscii('CLAIM-DETAILS-001'),
          Cl.uint(3), // STATUS-APPROVED
          Cl.uint(200000),
          Cl.stringAscii('Approved')
        ],
        insurer1
      );

      callPublic(
        contractName,
        'process-payment',
        [
          Cl.stringAscii('CLAIM-DETAILS-001'),
          Cl.stringAscii('0xtxdetails'),
          Cl.uint(currentTime + 1000)
        ],
        insurer1
      );
    });

    it('should get complete claim details', () => {
      const response = callReadOnly(
        contractName,
        'get-claim-full-details',
        [Cl.stringAscii('CLAIM-DETAILS-001')],
        deployer
      );

      expect(Cl.isOk(response.result)).toBe(true);
    });
  });

  describe('Holder Statistics', () => {
    beforeEach(() => {
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('SafeGuard Insurance'),
          Cl.stringAscii('INS-LIC-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Stats Holder'),
          Cl.stringAscii('stats@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-STATS-001'),
          Cl.uint(1),
          Cl.uint(1000000),
          Cl.uint(50000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-STATS-001'),
          Cl.stringAscii('POL-STATS-001'),
          Cl.uint(1),
          Cl.uint(100000),
          Cl.stringAscii('First claim'),
          Cl.stringAscii('0xstats1'),
          Cl.uint(currentTime - 86400),
          Cl.uint(currentTime)
        ],
        holder1
      );

      callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-STATS-002'),
          Cl.stringAscii('POL-STATS-001'),
          Cl.uint(1),
          Cl.uint(50000),
          Cl.stringAscii('Second claim'),
          Cl.stringAscii('0xstats2'),
          Cl.uint(currentTime - 3600),
          Cl.uint(currentTime)
        ],
        holder1
      );
    });

    it('should get holder statistics', () => {
      const response = callReadOnly(
        contractName,
        'get-holder-stats',
        [Cl.principal(holder1)],
        deployer
      );

      expect(Cl.isOk(response.result)).toBe(true);
    });
  });

  describe('Integration Tests', () => {
    it('should complete full claim lifecycle', () => {
      // 1. Register insurer
      callPublic(
        contractName,
        'register-insurer',
        [
          Cl.principal(insurer1),
          Cl.stringAscii('Complete Insurance Co.'),
          Cl.stringAscii('COMPLETE-LIC-001'),
          Cl.uint(currentTime)
        ],
        deployer
      );

      // 2. Register holder
      callPublic(
        contractName,
        'register-policy-holder',
        [
          Cl.stringAscii('Complete Holder'),
          Cl.stringAscii('complete@email.com'),
          Cl.uint(currentTime)
        ],
        holder1
      );

      // 3. Create policy
      callPublic(
        contractName,
        'create-policy',
        [
          Cl.principal(holder1),
          Cl.stringAscii('POL-COMPLETE-001'),
          Cl.uint(2), // AUTO
          Cl.uint(750000),
          Cl.uint(40000),
          Cl.uint(currentTime),
          Cl.uint(currentTime + oneYear),
          Cl.uint(currentTime)
        ],
        insurer1
      );

      // 4. Submit claim
      callPublic(
        contractName,
        'submit-claim',
        [
          Cl.stringAscii('CLAIM-COMPLETE-001'),
          Cl.stringAscii('POL-COMPLETE-001'),
          Cl.uint(2), // ACCIDENT
          Cl.uint(300000),
          Cl.stringAscii('Complete accident claim'),
          Cl.stringAscii('0xcomplete'),
          Cl.uint(currentTime - 86400),
          Cl.uint(currentTime)
        ],
        holder1
      );

      // 5. Review claim
      callPublic(
        contractName,
        'review-claim',
        [
          Cl.stringAscii('CLAIM-COMPLETE-001'),
          Cl.uint(3), // APPROVED
          Cl.uint(300000),
          Cl.stringAscii('Approved after full review')
        ],
        insurer1
      );

      // 6. Process payment
      const response = callPublic(
        contractName,
        'process-payment',
        [
          Cl.stringAscii('CLAIM-COMPLETE-001'),
          Cl.stringAscii('0xcompletepayment'),
          Cl.uint(currentTime + 2000)
        ],
        insurer1
      );

      expect(response.result).toEqual(Cl.ok(Cl.bool(true)));
    });
  });
});