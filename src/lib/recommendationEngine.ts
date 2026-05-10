import type { Zone, WaterBalanceSnapshot, IrrigationRecommendation, RecommendationUrgency } from './database.types';

export interface ZoneRecommendationInput {
  zone: Zone;
  latestBalance: WaterBalanceSnapshot | null;
  recentReadings: { type: string; value: number; recorded_at: string }[];
  etForecast?: number;
  rainfallForecast?: number;
}

export function computeRecommendation(
  input: ZoneRecommendationInput
): Omit<IrrigationRecommendation, 'id' | 'created_at' | 'acknowledged' | 'acknowledged_by' | 'acknowledged_at'> {
  const { zone, latestBalance, etForecast = 0, rainfallForecast = 0 } = input;
  const fc = zone.field_capacity;
  const wp = zone.wilting_point;
  const rootDepth = zone.rooting_depth_inches;
  const totalPAW = (fc - wp) * rootDepth;

  let deficit = 0;
  let cwsi = 0;
  let currentStorage = fc * rootDepth;
  let confidence = 0.5;

  if (latestBalance) {
    deficit = latestBalance.deficit_inches;
    cwsi = latestBalance.cwsi;
    currentStorage = latestBalance.soil_water_storage;
    confidence = 0.8;
  } else {
    deficit = totalPAW * 0.3;
    confidence = 0.3;
  }

  const deficitFraction = totalPAW > 0 ? deficit / totalPAW : 0;

  let irrigate = false;
  let urgency: RecommendationUrgency = 'monitor';
  let recommendedVolume = 0;
  let reasoning = '';

  if (deficitFraction >= 0.8 || cwsi > 0.8) {
    irrigate = true; urgency = 'immediate';
    reasoning = `Critical deficit (${(deficitFraction * 100).toFixed(0)}% PAW depleted). `;
  } else if (deficitFraction >= 0.6 || cwsi > 0.6) {
    irrigate = true; urgency = 'today';
    reasoning = `Significant deficit (${(deficitFraction * 100).toFixed(0)}% PAW depleted). `;
  } else if (deficitFraction >= 0.5 || cwsi > 0.4) {
    irrigate = true; urgency = 'tomorrow';
    reasoning = `Moderate deficit (${(deficitFraction * 100).toFixed(0)}% PAW depleted). `;
  } else if (deficitFraction >= 0.3 && etForecast > 0.25) {
    irrigate = true; urgency = 'within_3_days';
    reasoning = `Manageable deficit with elevated ET forecast (${etForecast.toFixed(2)} in/day). `;
  } else if (latestBalance?.soil_moisture_status === 'too_wet') {
    urgency = 'skip';
    reasoning = 'Soil at or above field capacity. ';
  } else {
    urgency = 'monitor';
    reasoning = 'Soil moisture within optimal range. ';
  }

  if (rainfallForecast > 0.25) {
    if (urgency === 'today') urgency = 'tomorrow';
    else if (urgency === 'tomorrow') urgency = 'within_3_days';
    reasoning += `Rainfall forecast of ${rainfallForecast.toFixed(2)}" reduces urgency. `;
  }

  if (irrigate) {
    const targetStorage = fc * rootDepth * 0.9;
    const rawVolume = Math.max(0, targetStorage - currentStorage);
    recommendedVolume = rawVolume / zone.irrigation_efficiency;
    reasoning += `Apply ${recommendedVolume.toFixed(2)}" at ${(zone.irrigation_efficiency * 100).toFixed(0)}% efficiency.`;
  }

  const durationMinutes = zone.flow_rate_gpm > 0 && zone.area_acres > 0
    ? (recommendedVolume * zone.area_acres * 27154) / zone.flow_rate_gpm
    : recommendedVolume * 60;

  const stageMods: Record<string, number> = {
    flowering: 1.2, fruiting: 1.15, vegetative: 1.0,
    seedling: 0.9, germination: 0.8, maturation: 0.7, dormant: 0.3,
  };
  const priorityMods: Record<string, number> = { critical: 1.2, high: 1.1, medium: 1.0, low: 0.9 };
  const adjustedConfidence = Math.min(0.99, confidence * (stageMods[zone.crop_stage] ?? 1.0) * (priorityMods[zone.priority_level] ?? 1.0));

  const validUntil = new Date();
  validUntil.setHours(validUntil.getHours() + 24);

  return {
    zone_id: zone.id,
    generated_at: new Date().toISOString(),
    valid_until: validUntil.toISOString(),
    irrigate,
    urgency,
    recommended_volume_inches: Math.round(recommendedVolume * 100) / 100,
    recommended_duration_minutes: Math.round(durationMinutes),
    confidence_score: Math.round(adjustedConfidence * 100) / 100,
    moisture_deficit_inches: Math.round(deficit * 100) / 100,
    cwsi: Math.round(cwsi * 100) / 100,
    et_forecast_inches: etForecast,
    reasoning: reasoning.trim(),
  };
}

export function computeWaterBalance(
  zone: Zone,
  previousBalance: WaterBalanceSnapshot | null,
  inputs: { rainfall: number; irrigation: number; et: number; soilMoisture?: number; soilEC?: number },
  date: string
): Omit<WaterBalanceSnapshot, 'id' | 'created_at'> {
  const fc = zone.field_capacity;
  const wp = zone.wilting_point;
  const rootDepth = zone.rooting_depth_inches;
  const fcStorage = fc * rootDepth;
  const wpStorage = wp * rootDepth;

  let storage = (previousBalance?.soil_water_storage ?? fcStorage * 0.75)
    + inputs.rainfall + inputs.irrigation - inputs.et;

  const deepDrainage = Math.max(0, storage - fcStorage);
  storage = Math.min(fcStorage, Math.max(wpStorage, storage));

  if (inputs.soilMoisture !== undefined) {
    storage = storage * 0.3 + (inputs.soilMoisture * rootDepth) * 0.7;
    storage = Math.min(fcStorage, Math.max(wpStorage, storage));
  }

  const paw = Math.max(0, storage - wpStorage);
  const deficit = Math.max(0, fcStorage - storage);
  const pawFraction = (fcStorage - wpStorage) > 0 ? paw / (fcStorage - wpStorage) : 0;

  const status = pawFraction < 0.25 ? 'too_dry' : pawFraction > 0.95 ? 'too_wet' : 'optimal';
  const etActual = Math.min(inputs.et, paw * 0.5);
  const cwsi = inputs.et > 0 ? Math.max(0, Math.min(1, 1 - etActual / inputs.et)) : 0;

  return {
    zone_id: zone.id,
    snapshot_date: date,
    soil_water_storage: Math.round(storage * 1000) / 1000,
    field_capacity_storage: fcStorage,
    wilting_point_storage: wpStorage,
    plant_available_water: Math.round(paw * 1000) / 1000,
    deficit_inches: Math.round(deficit * 1000) / 1000,
    rainfall_inches: inputs.rainfall,
    irrigation_inches: inputs.irrigation,
    et_inches: inputs.et,
    deep_drainage_inches: Math.round(deepDrainage * 1000) / 1000,
    soil_moisture_status: status,
    cwsi: Math.round(cwsi * 1000) / 1000,
    soil_ec_avg: inputs.soilEC ?? null,
  };
}
