import type {
  BulkImportApi,
  ImportModule,
  ImportStagingRow,
  JobListItem,
  JobStatusResponse,
} from '../types/import';
import { buildMockXlsxBlob } from '../utils/xlsxBuilder';

const MOCK_MODULES: ImportModule[] = [
  {
    moduleCode: 'CUSTOMER',
    displayName: 'Customers',
    isEnabled: true,
    templateVersion: 1,
    maxRows: 5000,
    quotaBalanceType: 'CUSTOMER',
    previewColumnNames: [
      'Customer Name *',
      'Customer Type *',
      'Country *',
      'Email',
      'Phone',
    ],
  },
  {
    moduleCode: 'PRODUCT',
    displayName: 'Products & Services',
    isEnabled: true,
    templateVersion: 1,
    maxRows: 5000,
    quotaBalanceType: null,
    previewColumnNames: [
      'Product Name *',
      'Type *',
      'Unit *',
      'Category',
      'Price *',
      'Tax Scheme',
    ],
  },
];

const TEMPLATE_HEADERS: Record<string, string[]> = {
  CUSTOMER: [
    'Customer Name *',
    'Customer Type *',
    'Country *',
    'External Code',
    'Description',
    'Billing Currency *',
    'Account Name',
    'Tax ID Type',
    'Tax ID',
    'Payment Term',
    'Contact First Name',
    'Contact Last Name',
    'Email',
    'Phone',
    'Address Line',
    'City',
    'State',
    'Postcode',
    'Address Country',
  ],
  PRODUCT: [
    'Product Name *',
    'Type *',
    'Description',
    'Unit *',
    'Sellable',
    'Category',
    'HSN/SAC',
    'Currency *',
    'Price *',
    'Includes Tax',
    'Tax Scheme',
  ],
};

interface MockJobRecord {
  status: JobStatusResponse;
  rows: ImportStagingRow[];
  validatePollTicks: number;
  commitPollTicks: number;
  simulateQuotaError: boolean;
  simulateClean: boolean;
}

const jobsStore = new Map<string, MockJobRecord>();
const jobOrder: string[] = [];

function computeCommitBlockedReason(job: JobStatusResponse, skipInvalid: boolean): string | null {
  if (job.isSuperseded) return 'A newer upload supersedes this one.';
  if (job.status !== 'VALIDATED_CLEAN' && job.status !== 'VALIDATED_WITH_ERRORS') {
    return `Job is ${job.status}.`;
  }
  if (job.jobErrors.some((e) => e.code === 'QUOTA_EXCEEDED')) {
    return 'Subscription limit exceeded.';
  }
  if (job.errorRowCount > 0 && !skipInvalid) {
    return `${job.errorRowCount} rows have errors.`;
  }
  return null;
}

function makeCustomerRows(clean: boolean): ImportStagingRow[] {
  if (clean) {
    return [
      {
        rowId: 1,
        rowNumber: 2,
        status: 'VALID',
        previewData: {
          'Customer Name *': 'Acme Cloud Pvt Ltd',
          'Customer Type *': 'BUSINESS',
          'Country *': 'India (IN)',
          Email: 'billing@acmecloud.in',
          Phone: '+91-9820112233',
        },
        errors: null,
      },
      {
        rowId: 2,
        rowNumber: 3,
        status: 'VALID',
        previewData: {
          'Customer Name *': 'Northstar Logistics',
          'Customer Type *': 'BUSINESS',
          'Country *': 'United States (US)',
          Email: 'ap@northstar.io',
          Phone: '+1-415-555-0140',
        },
        errors: null,
      },
      {
        rowId: 3,
        rowNumber: 4,
        status: 'VALID',
        previewData: {
          'Customer Name *': 'Sora Retail LLP',
          'Customer Type *': 'INDIVIDUAL',
          'Country *': 'India (IN)',
          Email: 'accounts@soraretail.com',
          Phone: '+91-9811004455',
        },
        errors: null,
      },
      {
        rowId: 4,
        rowNumber: 5,
        status: 'VALID',
        previewData: {
          'Customer Name *': 'Kestrel Foods',
          'Customer Type *': 'BUSINESS',
          'Country *': 'Singapore (SG)',
          Email: 'finance@kestrel.sg',
          Phone: '+65-6789-0123',
        },
        errors: null,
      },
    ];
  }

  return [
    {
      rowId: 1,
      rowNumber: 2,
      status: 'VALID',
      previewData: {
        'Customer Name *': 'Acme Cloud Pvt Ltd',
        'Customer Type *': 'BUSINESS',
        'Country *': 'India (IN)',
        Email: 'billing@acmecloud.in',
        Phone: '+91-9820112233',
      },
      errors: null,
    },
    {
      rowId: 2,
      rowNumber: 3,
      status: 'INVALID',
      previewData: {
        'Customer Name *': 'Northstar Logistics',
        'Customer Type *': 'BUSINESS',
        'Country *': 'Indea',
        Email: 'ap@northstar.io',
        Phone: '+1-415-555-0140',
      },
      errors: [
        {
          stage: 'FK',
          column: 'Country *',
          key: 'countryCode',
          code: 'FK_NOT_FOUND',
          message: "'Indea' not found in CountryMaster.",
          value: 'Indea',
        },
      ],
    },
    {
      rowId: 3,
      rowNumber: 4,
      status: 'INVALID',
      previewData: {
        'Customer Name *': 'Sora Retail LLP',
        'Customer Type *': 'ENTERPRISE',
        'Country *': 'India (IN)',
        Email: '',
        Phone: '',
      },
      errors: [
        {
          stage: 'TYPE',
          column: 'Customer Type *',
          key: 'customerType',
          code: 'INVALID_ENUM',
          message: "'ENTERPRISE' is not one of [BUSINESS, INDIVIDUAL].",
          value: 'ENTERPRISE',
        },
        {
          stage: 'ROW_RULE',
          column: 'Email',
          key: 'emailAddress',
          code: 'AT_LEAST_ONE_REQUIRED',
          message: 'Provide at least one of Email or Phone.',
        },
      ],
    },
    {
      rowId: 4,
      rowNumber: 5,
      status: 'INVALID',
      previewData: {
        'Customer Name *': 'Acme Cloud Pvt Ltd',
        'Customer Type *': 'BUSINESS',
        'Country *': 'India (IN)',
        Email: 'dup@acmecloud.in',
        Phone: '+91-9820112299',
      },
      errors: [
        {
          stage: 'DUPLICATE_IN_FILE',
          column: 'Customer Name *',
          key: 'customerName',
          code: 'DUPLICATE_IN_FILE',
          message: 'Duplicate Customer Name in file (also on row 2).',
          related: [2],
        },
      ],
    },
    {
      rowId: 5,
      rowNumber: 6,
      status: 'VALID',
      previewData: {
        'Customer Name *': 'Kestrel Foods',
        'Customer Type *': 'BUSINESS',
        'Country *': 'Singapore (SG)',
        Email: 'finance@kestrel.sg',
        Phone: '+65-6789-0123',
      },
      errors: null,
    },
  ];
}

function makeProductRows(clean: boolean): ImportStagingRow[] {
  if (clean) {
    return [
      {
        rowId: 101,
        rowNumber: 2,
        status: 'VALID',
        previewData: {
          'Product Name *': 'Pro Subscription Seat',
          'Type *': 'Service',
          'Unit *': 'Unit',
          Category: 'SaaS Plans',
          'Price *': 1499,
          'Tax Scheme': 'GST 18%',
        },
        errors: null,
      },
      {
        rowId: 102,
        rowNumber: 3,
        status: 'VALID',
        previewData: {
          'Product Name *': 'API Overages Pack',
          'Type *': 'Service',
          'Unit *': 'Pack',
          Category: 'Add-ons',
          'Price *': 499,
          'Tax Scheme': 'GST 18%',
        },
        errors: null,
      },
      {
        rowId: 103,
        rowNumber: 4,
        status: 'VALID',
        previewData: {
          'Product Name *': 'POS Thermal Printer',
          'Type *': 'Product',
          'Unit *': 'Piece',
          Category: 'Hardware',
          'Price *': 6200,
          'Tax Scheme': 'GST 18%',
        },
        errors: null,
      },
    ];
  }

  return [
    {
      rowId: 101,
      rowNumber: 2,
      status: 'VALID',
      previewData: {
        'Product Name *': 'Pro Subscription Seat',
        'Type *': 'Service',
        'Unit *': 'Unit',
        Category: 'SaaS Plans',
        'Price *': 1499,
        'Tax Scheme': 'GST 18%',
      },
      errors: null,
    },
    {
      rowId: 102,
      rowNumber: 3,
      status: 'INVALID',
      previewData: {
        'Product Name *': 'Legacy Addon',
        'Type *': 'BOOSTER',
        'Unit *': 'Unit',
        Category: 'Add-ons',
        'Price *': -10,
        'Tax Scheme': 'UNKNOWN_TAX',
      },
      errors: [
        {
          stage: 'TYPE',
          column: 'Type *',
          key: 'productType',
          code: 'INVALID_ENUM',
          message: "'BOOSTER' is not allowed. Pick Product or Service.",
          value: 'BOOSTER',
        },
        {
          stage: 'FK',
          column: 'Tax Scheme',
          key: 'taxScheme',
          code: 'FK_NOT_FOUND',
          message: "'UNKNOWN_TAX' not found in TaxSchemeMaster.",
          value: 'UNKNOWN_TAX',
        },
      ],
    },
    {
      rowId: 103,
      rowNumber: 4,
      status: 'INVALID',
      previewData: {
        'Product Name *': 'Existing Active Plan',
        'Type *': 'Service',
        'Unit *': 'Unit',
        Category: 'SaaS Plans',
        'Price *': 999,
        'Tax Scheme': 'GST 18%',
      },
      errors: [
        {
          stage: 'DUPLICATE_IN_DB',
          column: 'Product Name *',
          key: 'name',
          code: 'DUPLICATE_IN_DB',
          message: 'Active ProductOffering with this name already exists.',
          existingId: 'prod-8821',
        },
      ],
    },
  ];
}

function buildManifest(moduleCode: string, row: ImportStagingRow) {
  const short = String(row.rowNumber).padStart(4, '0');
  if (moduleCode === 'CUSTOMER') {
    return {
      primary: { model: 'Customer', pk: `cust-demo-${short}` },
      children: [
        { model: 'CustomerBillingAccount', pk: `cba-demo-${short}` },
        { model: 'FinanceAccount', pk: `fin-demo-${short}` },
        { model: 'SettlementAccount', pk: `set-demo-${short}` },
        { model: 'Contact', pk: `cnt-demo-${short}` },
      ],
      autoCreatedMasters: [],
      quotaConsumed: { balanceType: 'CUSTOMER', units: 1 },
    };
  }
  return {
    primary: { model: 'ProductOffering', pk: `po-demo-${short}` },
    children: [
      { model: 'ProductOfferingPrice', pk: `pop-demo-${short}` },
      { model: 'ProductOfferingTaxItem', pk: `pot-demo-${short}` },
    ],
    autoCreatedMasters: [
      {
        model: 'CategoryMaster',
        name: String(row.previewData.Category ?? 'General'),
      },
    ],
  };
}

function delay(ms = 180): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export const mockBulkImportApi: BulkImportApi = {
  async getImportModules() {
    await delay(120);
    return MOCK_MODULES;
  },

  async downloadTemplate(moduleCode: string) {
    await delay(150);
    const headers = TEMPLATE_HEADERS[moduleCode] ?? TEMPLATE_HEADERS.CUSTOMER;
    const sampleRow =
      moduleCode === 'PRODUCT'
        ? [
            'Sample SaaS Plan',
            'Service',
            'Monthly seat license',
            'Unit',
            'true',
            'SaaS Plans',
            '998314',
            'INR',
            1499,
            'false',
            'GST 18%',
          ]
        : [
            'Sample Customer Ltd',
            'BUSINESS',
            'India (IN)',
            'EXT-001',
            'Demo import row',
            'INR',
            'Primary Billing',
            'GSTIN',
            '27AABCU9603R1ZM',
            'NET_30',
            'Asha',
            'Mehta',
            'asha@sample.in',
            '+91-9820000001',
            '12 MG Road',
            'Mumbai',
            'Maharashtra',
            '400001',
            'India (IN)',
          ];
    const blob = buildMockXlsxBlob('Data', [headers, sampleRow]);
    return {
      blob,
      filename: `${moduleCode.toLowerCase()}_template_v1.xlsx`,
    };
  },

  async uploadFile({ moduleCode, file, supersedesJobId }) {
    await delay(220);

    // Auto-supersede latest non-terminal job for same module if supersedesJobId omitted
    let targetSupersede = supersedesJobId;
    if (!targetSupersede) {
      for (const id of jobOrder) {
        const existing = jobsStore.get(id);
        if (
          existing &&
          existing.status.moduleCode === moduleCode &&
          !['COMMITTED', 'COMMITTED_WITH_ERRORS', 'CANCELLED', 'SUPERSEDED', 'UNDONE'].includes(
            existing.status.status,
          )
        ) {
          targetSupersede = id;
          break;
        }
      }
    }

    let attemptNumber = 1;
    if (targetSupersede && jobsStore.has(targetSupersede)) {
      const prev = jobsStore.get(targetSupersede)!;
      attemptNumber = prev.status.attemptNumber + 1;
      prev.status.isSuperseded = true;
      prev.status.status = 'SUPERSEDED';
      prev.status.canCommit = false;
      prev.status.commitBlockedReason = 'A newer upload supersedes this one.';
    }

    const jobId = `job-${crypto.randomUUID().slice(0, 8)}`;
    const lowerName = file.name.toLowerCase();
    const simulateQuotaError = lowerName.includes('quota');
    const simulateClean =
      Boolean(targetSupersede) ||
      lowerName.includes('clean') ||
      lowerName.includes('fixed') ||
      lowerName.includes('v2');

    const rows =
      moduleCode === 'PRODUCT'
        ? makeProductRows(simulateClean)
        : makeCustomerRows(simulateClean);

    const statusObj: JobStatusResponse = {
      jobId,
      moduleCode,
      status: 'UPLOADED',
      attemptNumber,
      isSuperseded: false,
      supersedesJobId: targetSupersede ?? null,
      fileName: file.name,
      totalRowCount: rows.length,
      validRowCount: 0,
      errorRowCount: 0,
      committedRowCount: 0,
      failedRowCount: 0,
      progressPct: 0,
      skipInvalidRows: false,
      jobErrors: [],
      quotaSnapshot:
        moduleCode === 'CUSTOMER'
          ? {
              balanceType: 'CUSTOMER',
              limit: 100,
              used: simulateQuotaError ? 99 : 42,
              remaining: simulateQuotaError ? 1 : 58,
            }
          : null,
      canCommit: false,
      commitBlockedReason: 'Job is UPLOADED.',
      createdAt: new Date().toISOString(),
    };

    jobsStore.set(jobId, {
      status: statusObj,
      rows,
      validatePollTicks: 0,
      commitPollTicks: 0,
      simulateQuotaError,
      simulateClean,
    });
    jobOrder.unshift(jobId);

    return {
      jobId,
      status: 'UPLOADED',
      attemptNumber,
    };
  },

  async getJobStatus({ jobId, skipInvalidRows }) {
    await delay(140);
    const record = jobsStore.get(jobId);
    if (!record) throw new Error(`Job ${jobId} not found`);

    const s = record.status;
    if (typeof skipInvalidRows === 'boolean') {
      s.skipInvalidRows = skipInvalidRows;
    }

    if (s.status === 'UPLOADED' || s.status === 'PARSING' || s.status === 'VALIDATING') {
      record.validatePollTicks += 1;
      if (record.validatePollTicks === 1) {
        s.status = 'VALIDATING';
        s.progressPct = 45;
      } else {
        const validCount = record.rows.filter((r) => r.status === 'VALID').length;
        const errorCount = record.rows.length - validCount;
        s.validRowCount = validCount;
        s.errorRowCount = errorCount;
        s.progressPct = 100;
        s.validationFinishedAt = new Date().toISOString();

        if (record.simulateQuotaError) {
          s.jobErrors = [
            {
              stage: 'QUOTA',
              code: 'QUOTA_EXCEEDED',
              message: `Requested ${validCount} CUSTOMER units, only 1 remaining in subscription quota.`,
            },
          ];
          s.status = 'VALIDATED_WITH_ERRORS';
        } else {
          s.status = errorCount === 0 ? 'VALIDATED_CLEAN' : 'VALIDATED_WITH_ERRORS';
        }
      }
    } else if (s.status === 'COMMITTING') {
      record.commitPollTicks += 1;
      const validRows = record.rows.filter((r) => r.status === 'VALID');
      if (record.commitPollTicks === 1 && validRows.length > 1) {
        const half = Math.ceil(validRows.length / 2);
        for (let i = 0; i < half; i++) {
          validRows[i].status = 'COMMITTED';
          validRows[i].committedAt = new Date().toISOString();
          validRows[i].createdManifest = buildManifest(s.moduleCode, validRows[i]);
        }
        s.committedRowCount = half;
        s.progressPct = Math.round((half / validRows.length) * 100);
      } else {
        const now = new Date().toISOString();
        for (const r of validRows) {
          r.status = 'COMMITTED';
          r.committedAt = now;
          r.createdManifest = buildManifest(s.moduleCode, r);
        }
        const totalCommitted = record.rows.filter((r) => r.status === 'COMMITTED').length;
        s.committedRowCount = totalCommitted;
        s.progressPct = 100;
        s.committedAt = now;
        s.status = s.errorRowCount > 0 ? 'COMMITTED_WITH_ERRORS' : 'COMMITTED';
        if (s.quotaSnapshot && typeof s.quotaSnapshot.used === 'number') {
          s.quotaSnapshot = {
            ...s.quotaSnapshot,
            used: s.quotaSnapshot.used + totalCommitted,
            remaining:
              typeof s.quotaSnapshot.limit === 'number'
                ? Math.max(0, s.quotaSnapshot.limit - (s.quotaSnapshot.used + totalCommitted))
                : null,
          };
        }
      }
    }

    const blockedReason = computeCommitBlockedReason(s, s.skipInvalidRows);
    s.commitBlockedReason = blockedReason;
    s.canCommit = blockedReason === null;

    return { ...s, jobErrors: [...s.jobErrors] };
  },

  async getJobRows({ jobId, page = 1, pageSize = 20, status = 'ALL' }) {
    await delay(120);
    const record = jobsStore.get(jobId);
    if (!record) throw new Error(`Job ${jobId} not found`);

    const mod = MOCK_MODULES.find((m) => m.moduleCode === record.status.moduleCode);
    const columns = mod?.previewColumnNames ?? [];
    const filtered =
      status === 'ALL' ? record.rows : record.rows.filter((r) => r.status === status);
    const totalCount = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const slice = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

    return {
      jobId,
      columns,
      rows: slice.map((r) => ({ ...r })),
      page: safePage,
      pageSize,
      totalCount,
      totalPages,
    };
  },

  async commitJob({ jobId, skipInvalidRows }) {
    await delay(160);
    const record = jobsStore.get(jobId);
    if (!record) throw new Error(`Job ${jobId} not found`);

    record.status.skipInvalidRows = skipInvalidRows;
    const blocked = computeCommitBlockedReason(record.status, skipInvalidRows);
    if (blocked) {
      throw new Error(blocked);
    }

    record.status.status = 'COMMITTING';
    record.status.progressPct = 10;
    record.status.canCommit = false;
    record.status.commitBlockedReason = 'Job is COMMITTING.';
    record.commitPollTicks = 0;

    return {
      jobId,
      status: 'COMMITTING',
    };
  },

  async cancelJob({ jobId }) {
    await delay(140);
    const record = jobsStore.get(jobId);
    if (!record) throw new Error(`Job ${jobId} not found`);
    record.status.status = 'CANCELLED';
    record.status.canCommit = false;
    record.status.commitBlockedReason = 'Job is CANCELLED.';
    return { jobId, status: 'CANCELLED' };
  },

  async getJobList(params) {
    await delay(100);
    const list: JobListItem[] = [];
    for (const id of jobOrder) {
      const r = jobsStore.get(id);
      if (!r) continue;
      if (params?.moduleCode && r.status.moduleCode !== params.moduleCode) continue;
      list.push({
        jobId: r.status.jobId,
        moduleCode: r.status.moduleCode,
        status: r.status.status,
        attemptNumber: r.status.attemptNumber,
        isSuperseded: r.status.isSuperseded,
        supersedesJobId: r.status.supersedesJobId,
        fileName: r.status.fileName,
        totalRowCount: r.status.totalRowCount,
        validRowCount: r.status.validRowCount,
        errorRowCount: r.status.errorRowCount,
        committedRowCount: r.status.committedRowCount,
        createdAt: r.status.createdAt ?? new Date().toISOString(),
      });
    }
    return list;
  },

  async downloadErrorReport(jobId: string) {
    await delay(160);
    const record = jobsStore.get(jobId);
    if (!record) throw new Error(`Job ${jobId} not found`);

    const mod = MOCK_MODULES.find((m) => m.moduleCode === record.status.moduleCode);
    const cols = mod?.previewColumnNames ?? [];
    const headerRow = [...cols, 'Row', 'Errors'];
    const dataRows = record.rows
      .filter((r) => r.errors && r.errors.length > 0)
      .map((r) => [
        ...cols.map((c) => {
          const v = r.previewData[c];
          return v === undefined || v === null ? '' : String(v);
        }),
        r.rowNumber,
        (r.errors ?? [])
          .map((e) => `[${e.code}] ${e.column || '-'}: ${e.message}`)
          .join('; '),
      ]);

    const blob = buildMockXlsxBlob('Errors', [headerRow, ...dataRows]);
    return {
      blob,
      filename: `error_report_${jobId}.xlsx`,
    };
  },
};
