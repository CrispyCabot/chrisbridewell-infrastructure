export interface CostReportConstructProps {
  readonly userPoolId: string;
  readonly adminGroup: string;
  /** Web origins allowed to call the cost API from a browser. */
  readonly allowedOrigins: string[];
  /** Tag key every app's resources carry; it must be an active cost allocation tag. */
  readonly tagKey: string;
  /** Further tag keys to activate for cost allocation alongside `tagKey`. */
  readonly extraCostAllocationTags: string[];
}
