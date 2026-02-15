//go:build integration

package repository

import (
	"context"
	"fmt"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/wait"

	"github.com/novamsg/backend/internal/user/domain"
)

var (
	testPool        *pgxpool.Pool
	testContactRepo *PostgresContactRepo
)

func TestMain(m *testing.M) {
	ctx := context.Background()

	req := testcontainers.ContainerRequest{
		Image:        "postgres:16-alpine",
		ExposedPorts: []string{"5432/tcp"},
		Env: map[string]string{
			"POSTGRES_USER":     "test",
			"POSTGRES_PASSWORD": "test",
			"POSTGRES_DB":       "nova_test",
		},
		WaitingFor: wait.ForLog("database system is ready to accept connections").
			WithOccurrence(2).
			WithStartupTimeout(60 * time.Second),
	}

	container, err := testcontainers.GenericContainer(ctx, testcontainers.GenericContainerRequest{
		ContainerRequest: req,
		Started:          true,
	})
	if err != nil {
		fmt.Printf("failed to start postgres container: %v\n", err)
		os.Exit(1)
	}
	defer container.Terminate(ctx)

	host, _ := container.Host(ctx)
	port, _ := container.MappedPort(ctx, "5432")

	dsn := fmt.Sprintf("postgres://test:test@%s:%s/nova_test?sslmode=disable", host, port.Port())
	testPool, err = pgxpool.New(ctx, dsn)
	if err != nil {
		fmt.Printf("failed to connect to postgres: %v\n", err)
		os.Exit(1)
	}
	defer testPool.Close()

	applyMigrations(ctx, testPool)
	testContactRepo = NewPostgresContactRepo(testPool)
	os.Exit(m.Run())
}

func applyMigrations(ctx context.Context, pool *pgxpool.Pool) {
	pool.Exec(ctx, `CREATE TABLE IF NOT EXISTS users (
		id TEXT NOT NULL,
		public_key BYTEA NOT NULL,
		display_name VARCHAR(64) NOT NULL DEFAULT 'Anonymous',
		created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
		CONSTRAINT users_pkey PRIMARY KEY (id)
	)`)

	pool.Exec(ctx, `CREATE TABLE IF NOT EXISTS contacts (
		owner_id TEXT NOT NULL,
		fingerprint TEXT NOT NULL,
		display_name VARCHAR(64) NOT NULL DEFAULT '',
		public_key TEXT NOT NULL DEFAULT '',
		avatar_url VARCHAR(512) NOT NULL DEFAULT '',
		added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
		verified BOOLEAN NOT NULL DEFAULT false,
		updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
		deleted BOOLEAN NOT NULL DEFAULT false,
		CONSTRAINT contacts_pkey PRIMARY KEY (owner_id, fingerprint),
		CONSTRAINT contacts_owner_fk FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
	)`)

	pool.Exec(ctx, `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1`)

	pool.Exec(ctx, `INSERT INTO users (id, public_key) VALUES ('owner-1', '\x00') ON CONFLICT DO NOTHING`)
}

func newContact(ownerID, fp, name string, version int) *domain.Contact {
	return &domain.Contact{
		OwnerID:     ownerID,
		Fingerprint: fp,
		DisplayName: name,
		PublicKey:   "pk-" + fp,
		AddedAt:     time.Now(),
		Version:     version,
	}
}

func cleanup(t *testing.T) {
	t.Helper()
	testPool.Exec(context.Background(), `DELETE FROM contacts WHERE owner_id = 'owner-1'`)
}

func TestUpsert_NewContact_GetsVersion1(t *testing.T) {
	cleanup(t)
	ctx := context.Background()

	c := newContact("owner-1", "fp-new-v1", "Alice", 0)
	if err := testContactRepo.Upsert(ctx, c); err != nil {
		t.Fatalf("upsert new contact: %v", err)
	}

	contacts, err := testContactRepo.GetAll(ctx, "owner-1")
	if err != nil {
		t.Fatalf("get all: %v", err)
	}
	if len(contacts) != 1 {
		t.Fatalf("got %d contacts, want 1", len(contacts))
	}
	if contacts[0].Version != 1 {
		t.Fatalf("version = %d, want 1", contacts[0].Version)
	}
}

func TestUpsert_SequentialUpdate_IncrementsVersion(t *testing.T) {
	cleanup(t)
	ctx := context.Background()

	c := newContact("owner-1", "fp-seq-v", "Bob", 0)
	if err := testContactRepo.Upsert(ctx, c); err != nil {
		t.Fatalf("insert: %v", err)
	}

	c.Version = 1
	c.DisplayName = "Bob Updated"
	if err := testContactRepo.Upsert(ctx, c); err != nil {
		t.Fatalf("update v1→v2: %v", err)
	}

	contacts, err := testContactRepo.GetAll(ctx, "owner-1")
	if err != nil {
		t.Fatalf("get all: %v", err)
	}
	if len(contacts) != 1 {
		t.Fatalf("got %d contacts, want 1", len(contacts))
	}
	if contacts[0].Version != 2 {
		t.Fatalf("version = %d, want 2", contacts[0].Version)
	}
	if contacts[0].DisplayName != "Bob Updated" {
		t.Fatalf("name = %q, want %q", contacts[0].DisplayName, "Bob Updated")
	}
}

func TestUpsert_RaceCondition_OptimisticLock(t *testing.T) {
	cleanup(t)
	ctx := context.Background()

	c := newContact("owner-1", "fp-race", "Original", 0)
	if err := testContactRepo.Upsert(ctx, c); err != nil {
		t.Fatalf("insert: %v", err)
	}

	var (
		wg      sync.WaitGroup
		mu      sync.Mutex
		results []error
	)

	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			update := &domain.Contact{
				OwnerID:     "owner-1",
				Fingerprint: "fp-race",
				DisplayName: fmt.Sprintf("Client-%d", idx),
				PublicKey:   "pk-fp-race",
				Version:     1,
			}
			err := testContactRepo.Upsert(ctx, update)
			mu.Lock()
			results = append(results, err)
			mu.Unlock()
		}(i)
	}
	wg.Wait()

	if len(results) != 2 {
		t.Fatalf("got %d results, want 2", len(results))
	}

	var successes, conflicts int
	for _, err := range results {
		if err == nil {
			successes++
		} else if err == domain.ErrVersionConflict {
			conflicts++
		} else {
			t.Fatalf("unexpected error: %v", err)
		}
	}

	if successes != 1 || conflicts != 1 {
		t.Fatalf("race condition: %d successes, %d conflicts — want 1 each", successes, conflicts)
	}

	contacts, err := testContactRepo.GetAll(ctx, "owner-1")
	if err != nil {
		t.Fatalf("get all: %v", err)
	}
	if len(contacts) != 1 {
		t.Fatalf("got %d contacts, want 1", len(contacts))
	}
	if contacts[0].Version != 2 {
		t.Fatalf("final version = %d, want 2", contacts[0].Version)
	}
}

func TestUpsert_WrongVersion_Returns_ErrVersionConflict(t *testing.T) {
	cleanup(t)
	ctx := context.Background()

	c := newContact("owner-1", "fp-wrong-v", "Charlie", 0)
	if err := testContactRepo.Upsert(ctx, c); err != nil {
		t.Fatalf("insert: %v", err)
	}

	c.Version = 99
	c.DisplayName = "Should Fail"
	err := testContactRepo.Upsert(ctx, c)
	if err != domain.ErrVersionConflict {
		t.Fatalf("got error %v, want ErrVersionConflict", err)
	}
}
