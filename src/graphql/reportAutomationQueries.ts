// GraphQL documents for Report Automation (ready to wire to HRM-backend)

export const GET_REPORT_AUTOMATIONS = `
  query GetReportAutomations($outletId: Int) {
    reportAutomations(outletId: $outletId) {
      id
      clientId
      outletId
      createdByUserId
      name
      description
      frequency
      reportType
      selectedMetrics
      groupBy
      dateRangePreset
      exportFormats
      emailEnabled
      emailRecipients
      whatsappEnabled
      whatsappRecipients
      isActive
      lastRunAt
      lastStatus
      createdAt
      updatedAt
    }
  }
`;

export const GET_REPORT_AUTOMATION_LOGS = `
  query GetReportAutomationLogs($automationId: Int!, $limit: Int, $offset: Int) {
    reportAutomationLogs(automationId: $automationId, limit: $limit, offset: $offset) {
      id
      automationId
      triggeredAt
      completedAt
      durationMs
      status
      channelsDispatched
      fileUrls
      errorDetails
      createdAt
    }
  }
`;

export const CREATE_REPORT_AUTOMATION = `
  mutation CreateReportAutomation($input: CreateReportAutomationInput!) {
    createReportAutomation(input: $input) {
      id
      name
      frequency
      isActive
    }
  }
`;

export const UPDATE_REPORT_AUTOMATION = `
  mutation UpdateReportAutomation($id: Int!, $input: UpdateReportAutomationInput!) {
    updateReportAutomation(id: $id, input: $input) {
      id
      name
      frequency
      isActive
    }
  }
`;

export const DELETE_REPORT_AUTOMATION = `
  mutation DeleteReportAutomation($id: Int!) {
    deleteReportAutomation(id: $id)
  }
`;

export const TOGGLE_REPORT_AUTOMATION = `
  mutation ToggleReportAutomation($id: Int!, $isActive: Boolean!) {
    toggleReportAutomation(id: $id, isActive: $isActive) {
      id
      isActive
    }
  }
`;
