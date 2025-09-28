import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";
import { OfflineSchedule } from "./offlineStorageService";

export interface ExportOptions {
  format: "pdf" | "ical" | "csv";
  dateRange: {
    startDate: string;
    endDate: string;
  };
  includeDetails: boolean;
  groupBy: "date" | "subject" | "none";
}

export interface ExportResult {
  success: boolean;
  filePath?: string;
  fileName?: string;
  message?: string;
}

class ExportService {
  /**
   * Export schedules in the specified format
   */
  async exportSchedules(
    schedules: OfflineSchedule[],
    options: ExportOptions
  ): Promise<ExportResult> {
    try {
      switch (options.format) {
        case "pdf":
          return await this.exportToPDF(schedules, options);
        case "ical":
          return await this.exportToICalendar(schedules, options);
        case "csv":
          return await this.exportToCSV(schedules, options);
        default:
          throw new Error("Unsupported export format");
      }
    } catch (error) {
      console.error("Export failed:", error);
      return {
        success: false,
        message: `Export failed: ${(error as Error).message}`,
      };
    }
  }

  /**
   * Export to PDF format
   */
  private async exportToPDF(
    schedules: OfflineSchedule[],
    options: ExportOptions
  ): Promise<ExportResult> {
    try {
      const html = this.generatePDFHTML(schedules, options);

      const { uri } = await Print.printToFileAsync({
        html,
        base64: false,
        width: 612, // Letter size width in points
        height: 792, // Letter size height in points
      });

      const fileName = `schedule_${this.formatDateForFilename(
        options.dateRange.startDate
      )}_to_${this.formatDateForFilename(options.dateRange.endDate)}.pdf`;
      const newPath = `${FileSystem.documentDirectory}${fileName}`;

      await FileSystem.moveAsync({
        from: uri,
        to: newPath,
      });

      // Share the file
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(newPath, {
          mimeType: "application/pdf",
          dialogTitle: "Share Schedule PDF",
        });
      }

      return {
        success: true,
        filePath: newPath,
        fileName,
        message: "PDF exported successfully",
      };
    } catch (error) {
      throw new Error(`PDF export failed: ${(error as Error).message}`);
    }
  }

  /**
   * Export to iCalendar format
   */
  private async exportToICalendar(
    schedules: OfflineSchedule[],
    options: ExportOptions
  ): Promise<ExportResult> {
    try {
      const icalContent = this.generateICalendarContent(schedules, options);

      const fileName = `schedule_${this.formatDateForFilename(
        options.dateRange.startDate
      )}_to_${this.formatDateForFilename(options.dateRange.endDate)}.ics`;
      const filePath = `${FileSystem.documentDirectory}${fileName}`;

      await FileSystem.writeAsStringAsync(filePath, icalContent);

      // Share the file
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(filePath, {
          mimeType: "text/calendar",
          dialogTitle: "Share Schedule Calendar",
        });
      }

      return {
        success: true,
        filePath,
        fileName,
        message: "iCalendar exported successfully",
      };
    } catch (error) {
      throw new Error(`iCalendar export failed: ${(error as Error).message}`);
    }
  }

  /**
   * Export to CSV format
   */
  private async exportToCSV(
    schedules: OfflineSchedule[],
    options: ExportOptions
  ): Promise<ExportResult> {
    try {
      const csvContent = this.generateCSVContent(schedules, options);

      const fileName = `schedule_${this.formatDateForFilename(
        options.dateRange.startDate
      )}_to_${this.formatDateForFilename(options.dateRange.endDate)}.csv`;
      const filePath = `${FileSystem.documentDirectory}${fileName}`;

      await FileSystem.writeAsStringAsync(filePath, csvContent);

      // Share the file
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(filePath, {
          mimeType: "text/csv",
          dialogTitle: "Share Schedule CSV",
        });
      }

      return {
        success: true,
        filePath,
        fileName,
        message: "CSV exported successfully",
      };
    } catch (error) {
      throw new Error(`CSV export failed: ${(error as Error).message}`);
    }
  }

  /**
   * Generate HTML content for PDF
   */
  private generatePDFHTML(
    schedules: OfflineSchedule[],
    options: ExportOptions
  ): string {
    const groupedSchedules = this.groupSchedules(schedules, options.groupBy);
    const startDate = new Date(
      options.dateRange.startDate
    ).toLocaleDateString();
    const endDate = new Date(options.dateRange.endDate).toLocaleDateString();

    let html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Class Schedule</title>
        <style>
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            margin: 20px;
            color: #333;
            line-height: 1.4;
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
            border-bottom: 2px solid #0066cc;
            padding-bottom: 20px;
          }
          .header h1 {
            color: #0066cc;
            margin: 0;
            font-size: 28px;
          }
          .header p {
            margin: 5px 0;
            color: #666;
            font-size: 14px;
          }
          .schedule-group {
            margin-bottom: 25px;
            page-break-inside: avoid;
          }
          .group-title {
            background-color: #f0f8ff;
            padding: 10px;
            border-left: 4px solid #0066cc;
            font-weight: bold;
            font-size: 16px;
            margin-bottom: 10px;
          }
          .schedule-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
            font-size: 12px;
          }
          .schedule-table th {
            background-color: #0066cc;
            color: white;
            padding: 8px;
            text-align: left;
            font-weight: bold;
          }
          .schedule-table td {
            padding: 8px;
            border: 1px solid #ddd;
          }
          .schedule-table tr:nth-child(even) {
            background-color: #f9f9f9;
          }
          .schedule-table tr:hover {
            background-color: #f0f8ff;
          }
          .time-cell {
            font-weight: bold;
            color: #0066cc;
          }
          .subject-cell {
            font-weight: bold;
          }
          .room-cell {
            color: #666;
          }
          .footer {
            margin-top: 30px;
            text-align: center;
            font-size: 10px;
            color: #999;
            border-top: 1px solid #ddd;
            padding-top: 10px;
          }
          @media print {
            body { margin: 0; }
            .schedule-group { page-break-inside: avoid; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>Class Schedule</h1>
          <p>Period: ${startDate} - ${endDate}</p>
          <p>Generated on: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}</p>
        </div>
    `;

    for (const [groupName, groupSchedules] of Object.entries(
      groupedSchedules
    )) {
      html += `
        <div class="schedule-group">
          ${
            options.groupBy !== "none"
              ? `<div class="group-title">${groupName}</div>`
              : ""
          }
          <table class="schedule-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Subject</th>
                <th>Course Code</th>
                ${
                  options.includeDetails ? "<th>Room</th><th>Semester</th>" : ""
                }
              </tr>
            </thead>
            <tbody>
      `;

      groupSchedules.forEach((schedule) => {
        const date = new Date(schedule.date).toLocaleDateString();
        const timeRange = `${schedule.startTime} - ${schedule.endTime}`;
        const room = schedule.room
          ? `${schedule.room.name} (${schedule.room.building})`
          : "TBA";

        html += `
          <tr>
            <td>${date}</td>
            <td class="time-cell">${timeRange}</td>
            <td class="subject-cell">${schedule.subject}</td>
            <td>${schedule.courseCode}</td>
            ${
              options.includeDetails
                ? `<td class="room-cell">${room}</td><td>${schedule.semester}</td>`
                : ""
            }
          </tr>
        `;
      });

      html += `
            </tbody>
          </table>
        </div>
      `;
    }

    html += `
        <div class="footer">
          <p>SPCC Schedule Management System</p>
          <p>This document contains ${schedules.length} scheduled classes</p>
        </div>
      </body>
      </html>
    `;

    return html;
  }

  /**
   * Generate iCalendar content
   */
  private generateICalendarContent(
    schedules: OfflineSchedule[],
    options: ExportOptions
  ): string {
    const now = new Date();
    const timestamp =
      now.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

    let ical = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//SPCC//Schedule Management System//EN
CALSCALE:GREGORIAN
METHOD:PUBLISH
X-WR-CALNAME:Class Schedule
X-WR-TIMEZONE:Asia/Manila
X-WR-CALDESC:Professor Class Schedule from SPCC
`;

    schedules.forEach((schedule) => {
      const startDateTime = this.createICalDateTime(
        schedule.date,
        schedule.startTime
      );
      const endDateTime = this.createICalDateTime(
        schedule.date,
        schedule.endTime
      );
      const uid = `${schedule.id}@spcc.edu.ph`;

      let location = "";
      if (schedule.room) {
        location = `${schedule.room.name}`;
        if (schedule.room.building) {
          location += `, ${schedule.room.building}`;
        }
      }

      let description = `Course: ${schedule.courseCode}\\nSemester: ${schedule.semester}\\nAcademic Year: ${schedule.academicYear}`;
      if (schedule.room) {
        description += `\\nRoom Type: ${schedule.room.type}\\nCapacity: ${schedule.room.capacity}`;
      }

      ical += `
BEGIN:VEVENT
UID:${uid}
DTSTAMP:${timestamp}
DTSTART:${startDateTime}
DTEND:${endDateTime}
SUMMARY:${schedule.subject}
DESCRIPTION:${description}
LOCATION:${location}
CATEGORIES:CLASS,TEACHING
STATUS:CONFIRMED
TRANSP:OPAQUE
END:VEVENT`;
    });

    ical += `
END:VCALENDAR`;

    return ical;
  }

  /**
   * Generate CSV content
   */
  private generateCSVContent(
    schedules: OfflineSchedule[],
    options: ExportOptions
  ): string {
    let headers = [
      "Date",
      "Day",
      "Start Time",
      "End Time",
      "Subject",
      "Course Code",
    ];

    if (options.includeDetails) {
      headers.push(
        "Room",
        "Building",
        "Room Type",
        "Capacity",
        "Semester",
        "Academic Year"
      );
    }

    let csv = headers.join(",") + "\n";

    schedules.forEach((schedule) => {
      const date = new Date(schedule.date);
      const dayName = date.toLocaleDateString("en-US", { weekday: "long" });
      const formattedDate = date.toLocaleDateString();

      let row = [
        `"${formattedDate}"`,
        `"${dayName}"`,
        `"${schedule.startTime}"`,
        `"${schedule.endTime}"`,
        `"${schedule.subject}"`,
        `"${schedule.courseCode}"`,
      ];

      if (options.includeDetails) {
        row.push(
          `"${schedule.room?.name || "TBA"}"`,
          `"${schedule.room?.building || ""}"`,
          `"${schedule.room?.type || ""}"`,
          `"${schedule.room?.capacity || ""}"`,
          `"${schedule.semester}"`,
          `"${schedule.academicYear}"`
        );
      }

      csv += row.join(",") + "\n";
    });

    return csv;
  }

  /**
   * Group schedules by the specified criteria
   */
  private groupSchedules(
    schedules: OfflineSchedule[],
    groupBy: string
  ): Record<string, OfflineSchedule[]> {
    if (groupBy === "none") {
      return { "All Schedules": schedules };
    }

    const grouped: Record<string, OfflineSchedule[]> = {};

    schedules.forEach((schedule) => {
      let key: string;

      switch (groupBy) {
        case "date":
          key = new Date(schedule.date).toLocaleDateString();
          break;
        case "subject":
          key = schedule.subject;
          break;
        default:
          key = "All Schedules";
      }

      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(schedule);
    });

    // Sort groups and schedules within groups
    Object.keys(grouped).forEach((key) => {
      grouped[key].sort((a, b) => {
        const dateCompare = a.date.localeCompare(b.date);
        if (dateCompare !== 0) return dateCompare;
        return a.startTime.localeCompare(b.startTime);
      });
    });

    return grouped;
  }

  /**
   * Create iCalendar datetime string
   */
  private createICalDateTime(date: string, time: string): string {
    const dateObj = new Date(`${date}T${time}`);
    return dateObj.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  }

  /**
   * Format date for filename (remove special characters)
   */
  private formatDateForFilename(date: string): string {
    return date.replace(/[^0-9]/g, "");
  }

  /**
   * Get available export formats
   */
  getAvailableFormats(): Array<{
    value: string;
    label: string;
    description: string;
  }> {
    return [
      {
        value: "pdf",
        label: "PDF Document",
        description: "Professional formatted document, ideal for printing",
      },
      {
        value: "ical",
        label: "iCalendar (.ics)",
        description: "Import into calendar apps like Google Calendar, Outlook",
      },
      {
        value: "csv",
        label: "CSV Spreadsheet",
        description: "Open in Excel, Google Sheets, or other spreadsheet apps",
      },
    ];
  }

  /**
   * Get available grouping options
   */
  getGroupingOptions(): Array<{ value: string; label: string }> {
    return [
      { value: "none", label: "No Grouping" },
      { value: "date", label: "Group by Date" },
      { value: "subject", label: "Group by Subject" },
    ];
  }

  /**
   * Validate export options
   */
  validateExportOptions(options: ExportOptions): string[] {
    const errors: string[] = [];

    if (!options.format || !["pdf", "ical", "csv"].includes(options.format)) {
      errors.push("Invalid export format");
    }

    if (!options.dateRange.startDate || !options.dateRange.endDate) {
      errors.push("Date range is required");
    }

    if (
      new Date(options.dateRange.startDate) >
      new Date(options.dateRange.endDate)
    ) {
      errors.push("Start date must be before end date");
    }

    if (!["date", "subject", "none"].includes(options.groupBy)) {
      errors.push("Invalid grouping option");
    }

    return errors;
  }

  /**
   * Get estimated file size (rough calculation)
   */
  estimateFileSize(schedules: OfflineSchedule[], format: string): string {
    const baseSize = schedules.length * 100; // Base bytes per schedule

    let multiplier = 1;
    switch (format) {
      case "pdf":
        multiplier = 10; // PDFs are larger
        break;
      case "ical":
        multiplier = 2;
        break;
      case "csv":
        multiplier = 1;
        break;
    }

    const sizeInBytes = baseSize * multiplier;

    if (sizeInBytes < 1024) {
      return `${sizeInBytes} B`;
    } else if (sizeInBytes < 1024 * 1024) {
      return `${(sizeInBytes / 1024).toFixed(1)} KB`;
    } else {
      return `${(sizeInBytes / (1024 * 1024)).toFixed(1)} MB`;
    }
  }
}

// Export singleton instance
export const exportService = new ExportService();
export default exportService;
