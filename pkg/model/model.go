package model

import (
	"log"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/andrewbytecoder/wkdm/pkg/common"
	"github.com/glebarez/sqlite"
	"gorm.io/driver/mysql"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	"k8s.io/klog/v2"
)

var (
	DB *gorm.DB

	initMu      sync.Mutex
	initialized bool
	currentType string
	currentDSN  string
)

type Model struct {
	ID        uint      `json:"id" gorm:"primarykey"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

func InitDB() {
	initMu.Lock()
	defer initMu.Unlock()

	dsn := common.DBDSN
	level := logger.Silent
	if klog.V(10).Enabled() {
		level = logger.Info
	}
	newLogger := logger.New(
		log.New(os.Stdout, "\r\n", log.LstdFlags), // io writer
		logger.Config{
			SlowThreshold: time.Second,
			LogLevel:      level,
			Colorful:      false,
		},
	)

	var err error
	if initialized && DB != nil && currentType == common.DBType && currentDSN == dsn {
		return
	}

	// If InitDB() is called again with a different DSN (common in tests),
	// close the previous connection to avoid file locks on Windows.
	if initialized {
		CloseDB()
	}

	cfg := &gorm.Config{
		Logger: newLogger,
	}
	if common.DBType == "sqlite" {
		DB, err = gorm.Open(sqlite.Open(dsn), cfg)
		if err != nil {
			panic("failed to connect database: " + err.Error())
		}
	}

	if common.DBType == "mysql" {
		mysqlDSN := strings.TrimPrefix(dsn, "mysql://")
		if !strings.Contains(mysqlDSN, "parseTime=") {
			separator := "?"
			if strings.Contains(mysqlDSN, "?") {
				separator = "&"
			}
			mysqlDSN = mysqlDSN + separator + "parseTime=true"
		}
		DB, err = gorm.Open(mysql.Open(mysqlDSN), cfg)
		if err != nil {
			panic("failed to connect database: " + err.Error())
		}
	}

	if common.DBType == "postgres" {
		DB, err = gorm.Open(postgres.Open(dsn), cfg)
		if err != nil {
			panic("failed to connect database: " + err.Error())
		}
	}

	initialized = true
	currentType = common.DBType
	currentDSN = dsn

	if DB == nil {
		panic("database connection is nil, check your DB_TYPE and DB_DSN settings")
	}

	// For SQLite we must enable foreign key enforcement explicitly.
	// SQLite has foreign key constraints defined in the schema but they are
	// not enforced unless PRAGMA foreign_keys = ON is set on the connection.
	if common.DBType == "sqlite" {
		if err := DB.Exec("PRAGMA foreign_keys = ON").Error; err != nil {
			panic("failed to enable sqlite foreign keys: " + err.Error())
		}
	}
	models := []interface{}{
		User{},
		Cluster{},
		GeneralSetting{},
		LDAPSetting{},
		OAuthProvider{},
		Role{},
		RoleAssignment{},
		ResourceHistory{},
		FavoriteResource{},
		ResourceTemplate{},
		PendingSession{},
		AIChatSession{},
		AIChatMessage{},
	}
	for _, model := range models {
		err = DB.AutoMigrate(model)
		if err != nil {
			panic("failed to migrate database: " + err.Error())
		}
	}

	sqldb, err := DB.DB()
	if err == nil {
		sqldb.SetMaxOpenConns(common.DBMaxOpenConns)
		sqldb.SetMaxIdleConns(common.DBMaxIdleConns)
		sqldb.SetConnMaxLifetime(common.DBMaxIdleTime)
	}
}

// CloseDB closes the underlying sql.DB connection if present.
// Safe to call multiple times.
func CloseDB() {
	if DB == nil {
		return
	}
	sqldb, err := DB.DB()
	if err == nil && sqldb != nil {
		_ = sqldb.Close()
	}
	DB = nil
	initialized = false
	currentType = ""
	currentDSN = ""
}
