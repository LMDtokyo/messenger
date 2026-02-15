package main

import (
	"encoding/json"
	"net/http"
	"os"
	"os/signal"
	"syscall"

	"github.com/redis/go-redis/v9"
	"go.uber.org/zap"

	"github.com/novamsg/backend/internal/sfu/handler"
	"github.com/novamsg/backend/internal/sfu/region"
	"github.com/novamsg/backend/internal/sfu/repository"
	sfurouter "github.com/novamsg/backend/internal/sfu/router"
	"github.com/novamsg/backend/internal/sfu/usecase"
	"github.com/novamsg/backend/pkg/logger"
	natsutil "github.com/novamsg/backend/pkg/nats"
)

func main() {
	log := logger.New("sfu")
	defer log.Sync()

	nc, err := natsutil.Connect(envOrDefault("NATS_URL", "nats://localhost:4222"))
	if err != nil {
		log.Fatal("nats connect failed", zap.Error(err))
	}
	defer nc.Close()

	rdb := redis.NewClient(&redis.Options{
		Addr: envOrDefault("DRAGONFLY_ADDR", "localhost:6379"),
	})
	defer rdb.Close()

	roomRepo := repository.NewDragonflyRoomRepo(rdb)

	createRoomUC := usecase.NewCreateRoom(roomRepo)
	joinRoomUC := usecase.NewJoinRoom(roomRepo)
	leaveRoomUC := usecase.NewLeaveRoom(roomRepo)
	forwardUC := usecase.NewForwardMedia(log)

	mediaRouter := sfurouter.New(forwardUC, log)

	regionSelector := region.NewSelector(
		envOrDefault("SFU_REGION", "eu-central-1"),
		loadRegions(envOrDefault("SFU_REGIONS_JSON", "[]")),
		log,
	)

	natsHandler := handler.NewNATSHandler(nc, createRoomUC, joinRoomUC, leaveRoomUC, mediaRouter, log)
	if err := natsHandler.Subscribe(); err != nil {
		log.Fatal("nats subscribe failed", zap.Error(err))
	}

	httpAddr := envOrDefault("SFU_HTTP_ADDR", ":8090")
	mux := http.NewServeMux()
	mux.HandleFunc("/ping", regionSelector.ServePing)
	mux.HandleFunc("/regions", regionSelector.ServeRegions)

	go func() {
		log.Info("sfu http started", zap.String("addr", httpAddr))
		if err := http.ListenAndServe(httpAddr, mux); err != nil {
			log.Error("http server error", zap.Error(err))
		}
	}()

	log.Info("sfu service started",
		zap.String("region", envOrDefault("SFU_REGION", "eu-central-1")),
	)

	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	<-sig

	log.Info("sfu service stopped")
}

func envOrDefault(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func loadRegions(raw string) []region.SFURegion {
	var regions []region.SFURegion
	json.Unmarshal([]byte(raw), &regions)
	return regions
}
