// PROTOTYPE - NOT FOR PRODUCTION
// Question: Một game thế giới mở kiểu GTA, nhìn từ trên xuống, bối cảnh Sài Gòn, chơi trên web có vui không?
// Date: 2026-11-26
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },
  // Driving (px/s; a city block is 384 px)
  bike_speed: { value: 235, min: 100, max: 450, step: 5 },
  bike_accel: { value: 300, min: 80, max: 800, step: 10 },
  bike_turn: { value: 3.6, min: 1, max: 7, step: 0.1 },         // rad/s at speed
  car_speed: { value: 275, min: 100, max: 500, step: 5 },
  car_accel: { value: 220, min: 60, max: 700, step: 10 },
  car_turn: { value: 2.7, min: 1, max: 6, step: 0.1 },
  sport_speed: { value: 370, min: 150, max: 600, step: 5 },
  sport_accel: { value: 380, min: 100, max: 900, step: 10 },
  bus_speed: { value: 160, min: 60, max: 300, step: 5 },
  bus_accel: { value: 110, min: 40, max: 400, step: 10 },
  police_speed: { value: 290, min: 100, max: 500, step: 5 },
  police_accel: { value: 260, min: 60, max: 700, step: 10 },
  grip: { value: 9, min: 1, max: 20, step: 0.5 },               // how fast sideways slide dies (1/s)
  handbrake_grip: { value: 1.4, min: 0.1, max: 8, step: 0.1 },  // grip while Space is held: drifts
  brake: { value: 480, min: 100, max: 1200, step: 20 },         // px/s²
  drag: { value: 70, min: 0, max: 400, step: 5 },               // px/s² coasting
  crash_damage: { value: 0.16, min: 0, max: 1, step: 0.01 },    // hp per px/s of impact over 45
  // On foot
  walk_speed: { value: 80, min: 30, max: 200, step: 5 },
  sprint_speed: { value: 135, min: 60, max: 300, step: 5 },
  player_hp: { value: 100, min: 20, max: 300, step: 10 },
  // City life
  traffic_count: { value: 75, min: 0, max: 160, step: 5 },
  bike_share: { value: 0.62, min: 0, max: 1, step: 0.02 },      // share of traffic on motorbikes
  traffic_speed: { value: 0.5, min: 0.2, max: 1, step: 0.05 },  // × the vehicle's top speed
  parked_count: { value: 16, min: 0, max: 60, step: 1 },
  ped_per_block: { value: 2.5, min: 0, max: 8, step: 0.5 },
  // Police
  patrol_cops: { value: 3, min: 0, max: 10, step: 1 },
  cops_per_star: { value: 2, min: 0, max: 5, step: 1 },
  cop_sight: { value: 400, min: 150, max: 900, step: 10 },      // px: a cop this close sees you
  search_radius: { value: 450, min: 100, max: 1200, step: 10 }, // px from where you were last seen
  escape_time: { value: 5, min: 1, max: 20, step: 0.5 },        // s unseen and outside the search area per star lost
  bust_time: { value: 2.2, min: 0.5, max: 6, step: 0.1 },       // s slow next to a cop before you are caught
  heat_hit_ped: { value: 0.5, min: 0, max: 3, step: 0.1 },      // stars
  heat_carjack_seen: { value: 1, min: 0, max: 3, step: 0.1 },
  heat_ram_cop: { value: 1, min: 0, max: 3, step: 0.1 },
  heat_steal_cop: { value: 2, min: 0, max: 5, step: 0.5 },
  // Money and missions
  start_money: { value: 200000, min: 0, max: 5000000, step: 50000 },   // đồng
  penalty: { value: 0.1, min: 0, max: 0.5, step: 0.01 },                // share of money lost when caught or hurt
  repair_cost: { value: 100000, min: 0, max: 1000000, step: 10000 },
  m1_reward: { value: 300000, min: 0, max: 5000000, step: 50000 },
  m1_time: { value: 35, min: 10, max: 120, step: 1 },                   // s
  m2_reward: { value: 500000, min: 0, max: 5000000, step: 50000 },
  m2_time: { value: 30, min: 10, max: 120, step: 1 },
  m3_reward: { value: 800000, min: 0, max: 5000000, step: 50000 },
  m3_time: { value: 60, min: 20, max: 240, step: 1 },
  m4_reward: { value: 1000000, min: 0, max: 5000000, step: 50000 },
  m5_reward: { value: 3000000, min: 0, max: 10000000, step: 100000 },
};
