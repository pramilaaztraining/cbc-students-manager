-- Table: public.app_users

-- DROP TABLE IF EXISTS public.app_users;

CREATE TABLE IF NOT EXISTS public.app_users
(
    id serial NOT NULL,
    email character varying(255) COLLATE pg_catalog."default",
    password_hash character varying(255) COLLATE pg_catalog."default",
    full_name character varying(150) COLLATE pg_catalog."default",
    is_anonymous boolean DEFAULT false,
    anonymous_id character varying(100) COLLATE pg_catalog."default",
    role_id integer DEFAULT 3,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    role character varying(30) COLLATE pg_catalog."default" DEFAULT 'student'::character varying,
    CONSTRAINT app_users_pkey PRIMARY KEY (id),
    CONSTRAINT app_users_anonymous_id_key UNIQUE (anonymous_id),
    CONSTRAINT app_users_email_key UNIQUE (email),
    CONSTRAINT app_users_role_id_fkey FOREIGN KEY (role_id)
        REFERENCES public.roles (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE NO ACTION
)

TABLESPACE pg_default;

ALTER TABLE IF EXISTS public.app_users
    OWNER to postgres;

--------------------==========

-- Table: public.admission_statuses

-- DROP TABLE IF EXISTS public.admission_statuses;

CREATE TABLE IF NOT EXISTS public.admission_statuses
(
    id serial NOT NULL,
    code character varying(40) COLLATE pg_catalog."default" NOT NULL,
    label_en character varying(100) COLLATE pg_catalog."default" NOT NULL,
    label_te character varying(120) COLLATE pg_catalog."default" NOT NULL,
    description text COLLATE pg_catalog."default" DEFAULT ''::text,
    badge_variant character varying(30) COLLATE pg_catalog."default" NOT NULL DEFAULT 'neutral'::character varying,
    step_order integer NOT NULL DEFAULT 1,
    can_access_portal boolean NOT NULL DEFAULT true,
    can_take_exam boolean NOT NULL DEFAULT false,
    is_read_only boolean NOT NULL DEFAULT false,
    is_terminal boolean NOT NULL DEFAULT false,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT admission_statuses_pkey PRIMARY KEY (id),
    CONSTRAINT admission_statuses_code_key UNIQUE (code)
)

TABLESPACE pg_default;

ALTER TABLE IF EXISTS public.admission_statuses
    OWNER to postgres;

    ------------------=========
    