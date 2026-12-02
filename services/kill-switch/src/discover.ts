import {
  GetResourcesCommand,
  ResourceGroupsTaggingAPIClient,
  type ResourceTagMapping,
} from '@aws-sdk/client-resource-groups-tagging-api';
import type { DiscoveredResources } from './DiscoveredResources.js';

const tagging = new ResourceGroupsTaggingAPIClient({});
const HTTP_API_ARN = /^arn:aws:apigateway:[^:]+::\/apis\/([^/]+)$/;
const FUNCTION_ARN = /^arn:aws:lambda:[^:]+:\d+:function:([^:]+)$/;

export async function discover(tagKey: string, excludedProjects: string[]): Promise<DiscoveredResources> {
  const mappings: ResourceTagMapping[] = [];
  let token: string | undefined;
  do {
    const page = await tagging.send(
      new GetResourcesCommand({
        TagFilters: [{ Key: tagKey }],
        ResourceTypeFilters: ['lambda:function', 'apigateway'],
        ...(token ? { PaginationToken: token } : {}),
      }),
    );
    mappings.push(...(page.ResourceTagMappingList ?? []));
    token = page.PaginationToken || undefined;
  } while (token);

  const functionNames: string[] = [];
  const apiIds: string[] = [];
  for (const { ResourceARN: arn, Tags: tags } of mappings) {
    const project = tags?.find((tag) => tag.Key === tagKey)?.Value;
    if (!arn || !project || excludedProjects.includes(project)) continue;
    const fn = FUNCTION_ARN.exec(arn)?.[1];
    if (fn) functionNames.push(fn);
    const api = HTTP_API_ARN.exec(arn)?.[1];
    if (api) apiIds.push(api);
  }
  return { functionNames: functionNames.sort(), apiIds: apiIds.sort() };
}
