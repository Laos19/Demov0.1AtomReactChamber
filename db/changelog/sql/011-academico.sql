--liquibase formatted sql
--changeset arc:011-1 comment:Plan académico ordenado de cada docente
CREATE TABLE plan_academico (
  docente_id bigint PRIMARY KEY REFERENCES usuario(id),
  unidades jsonb NOT NULL CHECK (jsonb_typeof(unidades)='array'),
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
--rollback DROP TABLE plan_academico;

--changeset arc:011-2 comment:Banco de prácticas versionadas
CREATE TABLE practica_docente (
  id uuid PRIMARY KEY,
  docente_id bigint NOT NULL REFERENCES usuario(id),
  definicion jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  creada timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_practica_docente ON practica_docente(docente_id);
--rollback DROP TABLE practica_docente;

--changeset arc:011-3 comment:Actividad publicada conserva copia inmutable
CREATE TABLE evaluacion_aula (
  id uuid PRIMARY KEY,
  practica_id uuid NOT NULL REFERENCES practica_docente(id),
  version integer NOT NULL CHECK(version>0),
  docente_id bigint NOT NULL REFERENCES usuario(id),
  aula_id integer NOT NULL REFERENCES aula(id),
  definicion jsonb NOT NULL,
  vence timestamptz,
  publicada timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_eval_aula ON evaluacion_aula(aula_id);
CREATE INDEX ix_eval_docente ON evaluacion_aula(docente_id);
--rollback DROP TABLE evaluacion_aula;

--changeset arc:011-4 comment:Intentos y evidencia académica; nota calculada en el servidor
CREATE TABLE entrega_academica (
  id uuid PRIMARY KEY,
  evaluacion_id uuid NOT NULL REFERENCES evaluacion_aula(id),
  estudiante_id bigint NOT NULL REFERENCES usuario(id),
  iniciado timestamptz NOT NULL DEFAULT now(),
  finalizado timestamptz,
  evidencia jsonb,
  resultado jsonb,
  CHECK ((finalizado IS NULL AND resultado IS NULL AND evidencia IS NULL) OR (finalizado IS NOT NULL AND resultado IS NOT NULL AND evidencia IS NOT NULL))
);
CREATE INDEX ix_entrega_evaluacion_estudiante ON entrega_academica(evaluacion_id,estudiante_id);
--rollback DROP TABLE entrega_academica;

--changeset arc:011-5 comment:Comentarios del módulo académico (diccionario de datos y lint de tbls)
COMMENT ON TABLE plan_academico IS 'Plan curricular de cada docente: unidades y temas en el orden que él define.';
COMMENT ON COLUMN plan_academico.docente_id IS 'Docente dueño del plan (uno por docente).';
COMMENT ON COLUMN plan_academico.unidades IS 'Arreglo JSON de unidades con su título, temas y posición.';
COMMENT ON COLUMN plan_academico.actualizado_en IS 'Última vez que el docente guardó el plan.';
COMMENT ON TABLE practica_docente IS 'Banco de prácticas del docente (teoría, práctica o mixta), versionadas.';
COMMENT ON COLUMN practica_docente.docente_id IS 'Docente autor de la práctica.';
COMMENT ON COLUMN practica_docente.definicion IS 'Definición JSON: simulador, escenario, preguntas, acciones calificables y pesos de la rúbrica.';
COMMENT ON COLUMN practica_docente.version IS 'Versión de la práctica; aumenta en cada edición.';
COMMENT ON COLUMN practica_docente.creada IS 'Fecha de creación de la práctica.';
COMMENT ON TABLE evaluacion_aula IS 'Práctica publicada en un aula; guarda una copia inmutable de la definición al publicarse.';
COMMENT ON COLUMN evaluacion_aula.practica_id IS 'Práctica del banco que se publicó.';
COMMENT ON COLUMN evaluacion_aula.version IS 'Versión de la práctica en el momento de publicar.';
COMMENT ON COLUMN evaluacion_aula.docente_id IS 'Docente que publicó la actividad.';
COMMENT ON COLUMN evaluacion_aula.aula_id IS 'Aula a la que se asignó la actividad.';
COMMENT ON COLUMN evaluacion_aula.definicion IS 'Copia de la definición publicada (no cambia si se edita el banco).';
COMMENT ON COLUMN evaluacion_aula.vence IS 'Plazo de entrega (opcional).';
COMMENT ON COLUMN evaluacion_aula.publicada IS 'Fecha de publicación.';
COMMENT ON TABLE entrega_academica IS 'Intento de un estudiante en una actividad: evidencia y nota 0–20 calculada en el servidor.';
COMMENT ON COLUMN entrega_academica.evaluacion_id IS 'Actividad publicada a la que pertenece el intento.';
COMMENT ON COLUMN entrega_academica.estudiante_id IS 'Estudiante que realiza el intento.';
COMMENT ON COLUMN entrega_academica.iniciado IS 'Inicio del intento.';
COMMENT ON COLUMN entrega_academica.finalizado IS 'Entrega del intento (NULL mientras está en curso).';
COMMENT ON COLUMN entrega_academica.evidencia IS 'Eventos, datos experimentales y respuestas registradas.';
COMMENT ON COLUMN entrega_academica.resultado IS 'Nota 0–20, logro AD/A/B/C y detalle de la rúbrica.';
--rollback COMMENT ON TABLE plan_academico IS NULL; COMMENT ON TABLE practica_docente IS NULL; COMMENT ON TABLE evaluacion_aula IS NULL; COMMENT ON TABLE entrega_academica IS NULL;
