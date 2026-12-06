import { ProjectDefinition } from '@studio/core/model/types';
import {
  serializeProjectToJson,
  deserializeProjectFromJson,
} from '../../core/export/projectSerializer';
import {
  serializeProjectToXml,
  deserializeProjectFromXml,
} from '../../core/export/xmlSerializer';

/**
 * Triggers a browser file download from a string or Blob.
 */
export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Serializes and triggers browser download of project as .am.json.
 */
export function exportProjectAsJson(project: ProjectDefinition): void {
  const jsonStr = serializeProjectToJson(project, { pretty: true });
  const safeTitle = (project.title || 'project').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  downloadTextFile(`${safeTitle}.am.json`, jsonStr, 'application/json');
}

/**
 * Serializes and triggers browser download of project as .am.xml.
 */
export function exportProjectAsXml(project: ProjectDefinition): void {
  const xmlStr = serializeProjectToXml(project);
  const safeTitle = (project.title || 'project').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  downloadTextFile(`${safeTitle}.am.xml`, xmlStr, 'application/xml');
}

/**
 * Reads a File object and deserializes it into a validated ProjectDefinition.
 * Automatically sniffs whether the content is JSON or XML.
 */
export async function importProjectFromFile(file: File): Promise<ProjectDefinition> {
  const text = await file.text();
  const trimmed = text.trim();
  const lowerName = file.name.toLowerCase();

  const isXml = lowerName.endsWith('.xml') || trimmed.startsWith('<');
  const isJson = lowerName.endsWith('.json') || trimmed.startsWith('{');

  if (isXml) {
    try {
      return deserializeProjectFromXml(trimmed);
    } catch (xmlErr) {
      if (trimmed.startsWith('{')) {
        return deserializeProjectFromJson(trimmed);
      }
      throw new Error(`Invalid Alight Motion XML project: ${(xmlErr as Error).message}`);
    }
  }

  if (isJson) {
    try {
      return deserializeProjectFromJson(trimmed);
    } catch (jsonErr) {
      if (trimmed.startsWith('<')) {
        return deserializeProjectFromXml(trimmed);
      }
      throw new Error(`Invalid Alight Motion JSON project: ${(jsonErr as Error).message}`);
    }
  }

  // Fallback probe
  try {
    return deserializeProjectFromJson(trimmed);
  } catch {
    try {
      return deserializeProjectFromXml(trimmed);
    } catch {
      throw new Error(
        'Unsupported file format. Please upload a valid .am.json, .json, .am.xml, or .xml Alight Motion project file.'
      );
    }
  }
}
