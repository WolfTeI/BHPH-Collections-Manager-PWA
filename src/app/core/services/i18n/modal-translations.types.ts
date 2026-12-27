/**
 * Definiciones de tipos fuertemente tipados para modales y diálogos del sistema BHPH.
 * Cumple con el principio de Responsabilidad Única y separación modular (<300 líneas).
 */

export interface ModalTranslations {
  manualPayment: {
    title: string;
    dealLabel: string;
    selectDealPlaceholder: string;
    amountLabel: string;
    methodLabel: string;
    refLabel: string;
    cashOption: string;
    cashAppOption: string;
    cardOption: string;
    zelleOption: string;
    checkOption: string;
    cancel: string;
    submit: string;
  };
  dealPicker: {
    placeholder: string;
    searchPlaceholder: string;
    noResults: string;
  };
  splitModal: {
    title: string;
    originalDeposit: string;
    description: string;
    dealClientLabel: string;
    selectDealPlaceholder: string;
    salesOption: string;
    imputeToSales: string;
    amountLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    removeRowTitle: string;
    addRow: string;
    totalAssigned: string;
    difference: string;
    cancel: string;
    applySplit: string;
  };
  contractModal: {
    title: string;
    totalBalance: string;
    monthlyPayment: string;
    downBalance: string;
    pupsAndMonthlyTitle: string;
    addPupRow: string;
    table: {
      num: string;
      type: string;
      dueDate: string;
      baseAmount: string;
      tag: string;
      total: string;
      concept: string;
      status: string;
    };
    paidStatus: string;
    pendingStatus: string;
    close: string;
    saveSchedule: string;
  };
  noticeModal: {
    title: string;
    subtitle: string;
    dealLabel: string;
    dealPlaceholder: string;
    dealAssigned: string;
    amountLabel: string;
    channelLabel: string;
    payerNameLabel: string;
    payerNamePlaceholder: string;
    dateLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    photoLabel: string;
    photoAttached: string;
    removePhoto: string;
    dropzoneText: string;
    selectFile: string;
    cancel: string;
    submit: string;
    invalidFileAlert: string;
    channels: {
      cashApp: string;
      zelle: string;
      atm: string;
      wire: string;
      venmo: string;
      other: string;
    };
  };
  noticePreviewModal: {
    title: string;
    clientFallback: string;
    closeTitle: string;
    noPhoto: string;
    noteLabel: string;
  };
  receiptModal: {
    title: string;
    officialReceipt: string;
    receiptNum: string;
    date: string;
    customerName: string;
    accountDeal: string;
    vehicleDesc: string;
    vin: string;
    amountPaid: string;
    paymentMethod: string;
    reference: string;
    remainingBalance: string;
    nextDueDate: string;
    thankYou: string;
    authorizedSig: string;
    close: string;
    printReceipt: string;
  };
  calibrateModal: {
    title: string;
    subtitle: string;
    dealLabel: string;
    clientLabel: string;
    vehicleLabel: string;
    dueAmountLabel: string;
    dueAmountHint: string;
    daysPastDueLabel: string;
    daysPastDueHint: string;
    nextDueDateLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    warningText: string;
    cancel: string;
    submit: string;
  };
  ptpModal: {
    title: string;
    subtitle: string;
    dealLabel: string;
    clientLabel: string;
    promisedDateLabel: string;
    promisedAmountLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    cancel: string;
    submit: string;
  };
  editDealModal: {
    title: string;
    subtitle: string;
    buyerNameLabel: string;
    phoneLabel: string;
    phonePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    vehicleDescLabel: string;
    stockNoLabel: string;
    vinLabel: string;
    cancel: string;
    save: string;
    successToast: string;
  };
}

export interface DialogTranslations {
  dismissNoticeConfirm: string;
  confirmRepo: (dealName: string, dealId: string) => string;
  repoPrompt: string;
  repoPromptDefault: string;
  confirmPayoff: (dealName: string, dealId: string) => string;
  payoffPrompt: string;
  payoffPromptDefault: string;
  dealerCenterSuccess: (total: number, rematched: number) => string;
  dealerCenterError: (err: unknown) => string;
  chaseCsvError: (err: unknown) => string;
  singleReconcileError: (err: unknown) => string;
  batchReconcileError: (err: unknown) => string;
  splitError: (err: unknown) => string;
  contractError: (err: unknown) => string;
  receiptError: (err: unknown) => string;
  manualPaymentError: (err: unknown) => string;
  noticeError: (err: unknown) => string;
  repoError: (err: unknown) => string;
  payoffError: (err: unknown) => string;
}
