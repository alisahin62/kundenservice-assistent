CREATE TABLE "appointment_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"contact" text NOT NULL,
	"patient_status" text NOT NULL,
	"insurance" text NOT NULL,
	"reason" text NOT NULL,
	"preferred_time" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
