import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({
  adapter,
  // Holds private details (allergies, documents, references), and these people are returned by many
  // endpoints. Only the admin review endpoints opt in, with omit: { extraDetails: false }.
  omit: { student: { extraDetails: true }, coachReferee: { extraDetails: true }, member: { extraDetails: true } },
  // Typed as the plain client so it can be passed where a transaction client is expected.
}) as unknown as PrismaClient;

export default prisma;
