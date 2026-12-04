import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type SqlValue = string | number | null;

/**
 * Parses MySQL INSERT INTO `table` (...) VALUES (...), (...); statements
 * using a character-level state machine to preserve escaped quotes and commas.
 */
function parseSqlInserts(sql: string, tableName: string): SqlValue[][] {
  const rows: SqlValue[][] = [];
  const headerRegex = new RegExp(
    `INSERT INTO \\\`${tableName}\\\`[^;]*?VALUES\\s*`,
    "g"
  );

  let match: RegExpExecArray | null;
  while ((match = headerRegex.exec(sql)) !== null) {
    let i = match.index + match[0].length;
    const len = sql.length;

    while (i < len) {
      // Skip whitespace, commas, and stray semicolons between tuples
      while (
        i < len &&
        (sql[i] === " " ||
          sql[i] === "\n" ||
          sql[i] === "\r" ||
          sql[i] === "\t" ||
          sql[i] === ",")
      ) {
        i++;
      }
      if (i < len && sql[i] === ";") {
        let peek = i + 1;
        while (
          peek < len &&
          (sql[peek] === " " ||
            sql[peek] === "\n" ||
            sql[peek] === "\r" ||
            sql[peek] === "\t")
        ) {
          peek++;
        }
        if (peek < len && sql[peek] === "(") {
          i = peek;
        } else {
          break;
        }
      }
      if (i >= len) {
        break;
      }
      if (sql[i] !== "(") {
        break;
      }

      // Parse one tuple (...)
      i++; // skip '('
      const tuple: SqlValue[] = [];
      while (i < len) {
        while (i < len && (sql[i] === " " || sql[i] === "\n" || sql[i] === "\r" || sql[i] === "\t")) {
          i++;
        }
        if (sql[i] === ")") {
          i++;
          break;
        }
        if (sql[i] === "'") {
          // Quoted string
          i++;
          let str = "";
          while (i < len) {
            const ch = sql[i];
            if (ch === "\\" && i + 1 < len) {
              const next = sql[i + 1];
              if (next === "n") str += "\n";
              else if (next === "r") str += "\r";
              else if (next === "t") str += "\t";
              else str += next;
              i += 2;
              continue;
            }
            if (ch === "'" && sql[i + 1] === "'") {
              str += "'";
              i += 2;
              continue;
            }
            if (ch === "'") {
              i++;
              break;
            }
            str += ch;
            i++;
          }
          tuple.push(str);
        } else {
          // Unquoted token (number or NULL)
          let token = "";
          while (i < len && sql[i] !== "," && sql[i] !== ")") {
            token += sql[i];
            i++;
          }
          const trimmed = token.trim();
          if (trimmed.toUpperCase() === "NULL" || trimmed === "") {
            tuple.push(null);
          } else {
            const num = Number(trimmed);
            tuple.push(Number.isNaN(num) ? trimmed : num);
          }
        }

        while (i < len && (sql[i] === " " || sql[i] === "\n" || sql[i] === "\r" || sql[i] === "\t")) {
          i++;
        }
        if (sql[i] === ",") {
          i++;
        }
      }
      if (tuple.length > 0) {
        rows.push(tuple);
      }
    }
  }

  return rows;
}

const REGION_COORDINATES: Record<string, { lat: number; lon: number }> = {
  "San Francisco Bay Area": { lat: 37.7749, lon: -122.4194 },
  "Greater Jakarta": { lat: -6.2088, lon: 106.8456 },
  "Tokyo Metropolitan Area": { lat: 35.6762, lon: 139.6503 },
  "Sydney Region": { lat: -33.8688, lon: 151.2093 },
  "Reykjavik Capital Region": { lat: 64.1466, lon: -21.9426 },
  "Metro Manila": { lat: 14.5995, lon: 120.9842 },
  "Greater Toronto Area": { lat: 43.6532, lon: -79.3832 },
  "Cape Town Metropolitan Area": { lat: -33.9249, lon: 18.4241 },
  "Mumbai Metropolitan Region": { lat: 19.076, lon: 72.8777 },
  "Rio de Janeiro Metropolitan Area": { lat: -22.9068, lon: -43.1729 },
  "New York City Metropolitan Area": { lat: 40.7128, lon: -74.006 },
  "Los Angeles County": { lat: 34.0522, lon: -118.2437 },
  "Chicago Metropolitan Area": { lat: 41.8781, lon: -87.6298 },
  "London Metropolitan Area": { lat: 51.5072, lon: -0.1276 },
  "Paris Metropolitan Area": { lat: 48.8566, lon: 2.3522 },
  "Houston Metropolitan Area": { lat: 29.7604, lon: -95.3698 },
  "Dallas-Fort Worth Metroplex": { lat: 32.7767, lon: -96.797 },
  "Mexico City Metropolitan Area": { lat: 19.4326, lon: -99.1332 },
  "Seoul Capital Area": { lat: 37.5665, lon: 126.978 },
  "Shanghai Metropolitan Area": { lat: 31.2304, lon: 121.4737 },
  "São Paulo Metropolitan Region": { lat: -23.5505, lon: -46.6333 },
  "Buenos Aires Metropolitan Area": { lat: -34.6037, lon: -58.3816 },
  "Moscow Metropolitan Area": { lat: 55.7558, lon: 37.6173 },
  "Delhi National Capital Region": { lat: 28.6139, lon: 77.209 },
  "Istanbul Metropolitan Municipality": { lat: 41.0082, lon: 28.9784 },
  "Santiago Metropolitan Region": { lat: -33.4489, lon: -70.6693 },
  "Karachi Metropolitan Area": { lat: 24.8607, lon: 67.0011 },
  "Kolkata Metropolitan Area": { lat: 22.5726, lon: 88.3639 },
  "Lagos Metropolitan Area": { lat: 6.5244, lon: 3.3792 },
  "Cairo Metropolitan Area": { lat: 30.0444, lon: 31.2357 },
  "Bangkok Metropolitan Region": { lat: 13.7563, lon: 100.5018 },
  "Tehran Metropolitan Area": { lat: 35.6892, lon: 51.389 },
  "Lima Metropolitan Area": { lat: -12.0464, lon: -77.0428 },
  "Nairobi Metropolitan Area": { lat: -1.2921, lon: 36.8219 },
  "Dhaka Metropolitan Area": { lat: 23.8103, lon: 90.4125 },
};

async function insertInChunks<T>(
  items: T[],
  chunkSize: number,
  fn: (chunk: T[]) => Promise<unknown>
) {
  for (let i = 0; i < items.length; i += chunkSize) {
    await fn(items.slice(i, i + chunkSize));
  }
}

async function main() {
  const sqlPath = path.join(
    process.cwd(),
    "prisma",
    "legacy-data",
    "disaster_preparedness_-_group_26.sql"
  );
  const sql = fs.readFileSync(sqlPath, "utf8");

  console.log("Clearing existing data...");
  await prisma.earlyWarning.deleteMany();
  await prisma.decisionSupportAction.deleteMany();
  await prisma.communicationChannel.deleteMany();
  await prisma.weatherReading.deleteMany();
  await prisma.forumPost.deleteMany();
  await prisma.resource.deleteMany();
  await prisma.disasterCatalog.deleteMany();
  await prisma.region.deleteMany();
  await prisma.populationStat.deleteMany();
  await prisma.allDisaster.deleteMany();
  await prisma.user.deleteMany();

  // 1. Users (hash passwords with bcryptjs)
  const userRows = parseSqlInserts(sql, "users");
  for (const row of userRows) {
    const rawType = String(row[0] ?? "User").toUpperCase();
    const userType = rawType === "ADMIN" ? "ADMIN" : "USER";
    const username = String(row[1]);
    const passwordHash = await bcrypt.hash(String(row[6] ?? "123456"), 10);
    await prisma.user.create({
      data: {
        userType,
        username,
        firstName: String(row[2] ?? ""),
        lastName: String(row[3] ?? ""),
        email: String(row[4] ?? ""),
        gender: String(row[5] ?? "Other"),
        passwordHash,
      },
    });
  }
  console.log(`Seeded ${userRows.length} users`);

  // 2. Regions (plus Dhaka since legacy dashboard defaults to Dhaka weather)
  const regionRows = parseSqlInserts(sql, "region");
  const regionsToInsert = regionRows.map((row) => {
    const name = String(row[1] ?? "Unknown");
    const coords = REGION_COORDINATES[name];
    return {
      regionId: String(row[0]),
      name,
      population: row[2] !== null ? Number(row[2]) : null,
      vulnerability: row[3] !== null ? String(row[3]) : null,
      infrastructure: row[4] !== null ? String(row[4]) : null,
      historicalDisasterData: row[5] !== null ? String(row[5]) : null,
      latitude: coords?.lat ?? null,
      longitude: coords?.lon ?? null,
    };
  });
  regionsToInsert.push({
    regionId: "REGION000045",
    name: "Dhaka Metropolitan Area",
    population: 22478116,
    vulnerability: "High",
    infrastructure: "Dense urban road, riverine & drainage networks",
    historicalDisasterData: "Seasonal monsoon flooding, tropical cyclones, and heatwaves",
    latitude: REGION_COORDINATES["Dhaka Metropolitan Area"].lat,
    longitude: REGION_COORDINATES["Dhaka Metropolitan Area"].lon,
  });
  await prisma.region.createMany({ data: regionsToInsert });
  console.log(`Seeded ${regionsToInsert.length} regions`);

  // 3. Disaster Catalog
  const disasterRows = parseSqlInserts(sql, "disaster");
  await prisma.disasterCatalog.createMany({
    data: disasterRows.map((row) => ({
      disasterId: String(row[0]),
      type: String(row[1] ?? "Unknown"),
      severity: String(row[2] ?? "Medium"),
      location: row[3] !== null ? String(row[3]) : null,
      predictedImpact: row[4] !== null ? String(row[4]) : null,
    })),
  });
  console.log(`Seeded ${disasterRows.length} disaster templates`);

  // 4. Weather Readings
  const weatherRows = parseSqlInserts(sql, "weather");
  const regionMapIds = ["REGION000001", "REGION000002", "REGION000003", "REGION000004", "REGION000045"];
  await prisma.weatherReading.createMany({
    data: weatherRows.map((row, idx) => ({
      weatherId: String(row[0]),
      regionId: regionMapIds[idx] ?? null,
      temperature: row[1] !== null ? Number(row[1]) : null,
      humidity: row[2] !== null ? Number(row[2]) : null,
      windSpeed: row[3] !== null ? Number(row[3]) : null,
      precipitation: row[4] !== null ? Number(row[4]) : null,
      forecastData: row[5] !== null ? String(row[5]) : null,
    })),
  });
  console.log(`Seeded ${weatherRows.length} weather readings`);

  // 5. Resources
  const resourceRows = parseSqlInserts(sql, "resource");
  await prisma.resource.createMany({
    data: resourceRows.map((row) => ({
      resourceId: String(row[0]),
      type: String(row[1] ?? ""),
      quality: row[2] !== null ? String(row[2]) : null,
      location: String(row[3] ?? ""),
      status: String(row[4] ?? "Available"),
      source: row[5] !== null ? String(row[5]) : null,
    })),
  });
  console.log(`Seeded ${resourceRows.length} resources`);

  // 6. Communication Channels
  const channelRows = parseSqlInserts(sql, "communication_channels");
  await prisma.communicationChannel.createMany({
    data: channelRows.map((row) => ({
      channelId: String(row[0]),
      regionId: row[1] !== null ? String(row[1]) : null,
      name: String(row[2] ?? ""),
      description: row[3] !== null ? String(row[3]) : null,
    })),
  });
  console.log(`Seeded ${channelRows.length} communication channels`);

  // 7. Decision Support System
  const dssRows = parseSqlInserts(sql, "decision_support_system");
  await prisma.decisionSupportAction.createMany({
    data: dssRows.map((row) => ({
      decisionSupportId: String(row[0]),
      regionId: row[1] !== null ? String(row[1]) : null,
      time: row[2] ? new Date(String(row[2])) : new Date(),
      recommendedAction: String(row[3] ?? ""),
    })),
  });
  console.log(`Seeded ${dssRows.length} decision support actions`);

  // 8. Early Warnings (seed initial active alerts linking weather, regions, disasters)
  await prisma.earlyWarning.createMany({
    data: [
      {
        weatherDataId: "WEATHER000003",
        regionId: "REGION000045",
        disasterId: "EXT_LOW",
        severity: "High",
        title: "Elevated Heatwave Advisory - Dhaka Metropolitan Area",
        message: "High temperature (>30°C) combined with high urban density and vulnerable zones observed. Activate cooling shelters and hydration points.",
      },
      {
        weatherDataId: "WEATHER000002",
        regionId: "REGION000002",
        disasterId: "FLO_MEDIUM",
        severity: "Medium",
        title: "Monsoon Rainfall & Drainage Watch - Greater Jakarta",
        message: "Persistent rainfall expected across low-lying coastal basins. Monitor flood-prone corridors.",
      },
      {
        weatherDataId: "WEATHER000001",
        regionId: "REGION000001",
        disasterId: "EAR_HIGH",
        severity: "High",
        title: "Seismic Preparedness Readiness - San Francisco Bay Area",
        message: "Routine high-vulnerability seismic readiness check active across Bay Area emergency channels.",
      },
    ],
  });
  console.log("Seeded initial early warnings");

  // 9. Community Forum
  const forumRows = parseSqlInserts(sql, "community_forum");
  for (const row of forumRows) {
    const username = String(row[1]);
    const userExists = await prisma.user.findUnique({ where: { username } });
    if (userExists) {
      await prisma.forumPost.create({
        data: {
          username,
          postTitle: String(row[2] ?? ""),
          postContent: String(row[3] ?? ""),
          postDate: row[4] ? new Date(String(row[4])) : new Date(),
        },
      });
    }
  }
  console.log(`Seeded ${forumRows.length} forum posts`);

  // 10. Population Stats (chunked)
  const popRows = parseSqlInserts(sql, "population");
  const popData = popRows.map((row) => ({
    id: String(row[0]),
    country: row[1] !== null ? String(row[1]) : null,
    year: row[2] !== null ? Number(row[2]) : null,
    population: row[3] !== null ? Number(row[3]) : null,
    density: row[4] !== null ? Number(row[4]) : null,
    iso: row[5] !== null ? String(row[5]) : null,
    continent: row[6] !== null ? String(row[6]) : null,
  }));
  await insertInChunks(popData, 500, (chunk) =>
    prisma.populationStat.createMany({ data: chunk })
  );
  console.log(`Seeded ${popData.length} population records`);

  // 11. All Disasters (chunked ~15,407 records)
  const allDisasterRows = parseSqlInserts(sql, "all_disasters");
  const allDisasterData = allDisasterRows.map((row) => ({
    id: Number(row[0]),
    year: row[1] !== null ? Number(row[1]) : null,
    continent: row[2] !== null ? String(row[2]) : null,
    country: row[3] !== null ? String(row[3]) : null,
    iso: row[4] !== null ? String(row[4]) : null,
    groups: row[5] !== null ? String(row[5]) : null,
    subgroup: row[6] !== null ? String(row[6]) : null,
    type: row[7] !== null ? String(row[7]) : null,
    subtype: row[8] !== null ? String(row[8]) : null,
    deaths: row[9] !== null ? Number(row[9]) : null,
    entry: row[10] !== null ? String(row[10]) : null,
  }));
  await insertInChunks(allDisasterData, 500, (chunk) =>
    prisma.allDisaster.createMany({ data: chunk })
  );
  console.log(`Seeded ${allDisasterData.length} historical disaster records`);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
