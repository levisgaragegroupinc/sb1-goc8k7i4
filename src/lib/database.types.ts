export type WorkspaceRole = 'owner' | 'farm_manager' | 'agronomist' | 'external_viewer';
export type IrrigationType = 'drip' | 'pivot' | 'sprinkler' | 'flood' | 'subsurface';
export type ZonePriority = 'critical' | 'high' | 'medium' | 'low';
export type CropStage = 'germination' | 'seedling' | 'vegetative' | 'flowering' | 'fruiting' | 'maturation' | 'dormant';
export type SensorType =
  | 'soil_moisture' | 'soil_water_potential' | 'soil_ec' | 'soil_temperature'
  | 'air_temperature' | 'humidity' | 'vpd' | 'solar_radiation' | 'rainfall'
  | 'et_actual' | 'et_reference' | 'flow_meter' | 'pressure';
export type RecommendationUrgency = 'immediate' | 'today' | 'tomorrow' | 'within_3_days' | 'monitor' | 'skip';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  organization_display_name: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  invited_by: string | null;
  created_at: string;
  profiles?: Profile;
}

export interface Farm {
  id: string;
  workspace_id: string;
  name: string;
  location_lat: number | null;
  location_lng: number | null;
  boundary: unknown | null;
  timezone: string;
  climate_region: string;
  total_area_acres: number;
  created_at: string;
  updated_at: string;
}

export interface Field {
  id: string;
  farm_id: string;
  name: string;
  boundary: unknown | null;
  crop_type: string;
  planting_date: string | null;
  harvest_date: string | null;
  irrigation_type: IrrigationType;
  root_depth_inches: number;
  area_acres: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Zone {
  id: string;
  field_id: string;
  name: string;
  boundary: unknown | null;
  soil_type: string;
  irrigation_efficiency: number;
  flow_rate_gpm: number;
  rooting_depth_inches: number;
  crop_stage: CropStage;
  priority_level: ZonePriority;
  field_capacity: number;
  wilting_point: number;
  area_acres: number;
  valve_id: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Sensor {
  id: string;
  zone_id: string;
  name: string;
  sensor_type: SensorType;
  depth_inches: number;
  zentra_device_id: string;
  zentra_sensor_id: string;
  zentra_device_sn: string;
  unit: string;
  active: boolean;
  last_sync_at: string | null;
  created_at: string;
}

export interface SensorReading {
  id: string;
  sensor_id: string;
  zone_id: string;
  recorded_at: string;
  value: number;
  unit: string;
  quality_flag: string;
  created_at: string;
}

export interface ZentraIntegration {
  id: string;
  workspace_id: string;
  api_token: string;
  org_id: string;
  last_sync_at: string | null;
  sync_interval_minutes: number;
  sync_enabled: boolean;
  device_count: number;
  status: string;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface WaterBalanceSnapshot {
  id: string;
  zone_id: string;
  snapshot_date: string;
  soil_water_storage: number;
  field_capacity_storage: number;
  wilting_point_storage: number;
  plant_available_water: number;
  deficit_inches: number;
  rainfall_inches: number;
  irrigation_inches: number;
  et_inches: number;
  deep_drainage_inches: number;
  soil_moisture_status: string;
  cwsi: number;
  soil_ec_avg: number | null;
  created_at: string;
}

export interface IrrigationRecommendation {
  id: string;
  zone_id: string;
  generated_at: string;
  valid_until: string | null;
  irrigate: boolean;
  urgency: RecommendationUrgency;
  recommended_volume_inches: number;
  recommended_duration_minutes: number;
  confidence_score: number;
  moisture_deficit_inches: number;
  cwsi: number;
  et_forecast_inches: number;
  reasoning: string;
  acknowledged: boolean;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  created_at: string;
}

export interface IrrigationEvent {
  id: string;
  zone_id: string;
  started_at: string;
  ended_at: string | null;
  duration_minutes: number;
  volume_inches: number;
  volume_gallons: number;
  trigger_type: string;
  recommendation_id: string | null;
  notes: string;
  created_by: string | null;
  created_at: string;
}
