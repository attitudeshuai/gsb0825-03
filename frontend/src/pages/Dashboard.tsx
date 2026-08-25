import {
  Box,
  SimpleGrid,
  Text,
  useColorModeValue,
  Heading,
  Grid,
  GridItem,
  Flex,
  Icon,
  Badge,
} from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { FiBox, FiCalendar, FiAlertTriangle, FiCheckCircle, FiBell } from 'react-icons/fi'
import { equipmentAPI, maintenanceAPI, repairAPI } from '../services/api'

const typeMap: any = {
  daily: '日常保养',
  weekly: '周保养',
  monthly: '月保养',
  quarterly: '季度保养',
  yearly: '年度保养',
}

function getDueState(planDate: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(planDate)
  due.setHours(0, 0, 0, 0)
  const diff = Math.round((due.getTime() - today.getTime()) / 86400000)
  if (diff < 0) return { label: `已逾期 ${-diff} 天`, color: 'red' }
  if (diff === 0) return { label: '今日到期', color: 'orange' }
  return { label: `${diff} 天后到期`, color: 'yellow' }
}

export default function Dashboard() {
  const [equipmentStats, setEquipmentStats] = useState<any>(null)
  const [maintenanceStats, setMaintenanceStats] = useState<any>(null)
  const [repairStats, setRepairStats] = useState<any>(null)
  const [dueReminders, setDueReminders] = useState<any[]>([])

  useEffect(() => {
    loadStats()
  }, [])

  const loadStats = async () => {
    try {
      const [eqRes, mtRes, rpRes, reminderRes] = await Promise.all([
        equipmentAPI.stats(),
        maintenanceAPI.stats(),
        repairAPI.stats(),
        maintenanceAPI.reminders(),
      ])
      setEquipmentStats(eqRes.data)
      setMaintenanceStats(mtRes.data)
      setRepairStats(rpRes.data)
      setDueReminders(reminderRes.data.items || [])
    } catch (error) {
      console.error('加载统计数据失败', error)
    }
  }

  const statCards = [
    {
      title: '设备总数',
      value: equipmentStats?.total || 0,
      icon: FiBox,
      color: 'brand.500',
      bg: 'brand.50',
    },
    {
      title: '正常运行',
      value: equipmentStats?.normal || 0,
      icon: FiCheckCircle,
      color: 'green.500',
      bg: 'green.50',
    },
    {
      title: '待处理故障',
      value: repairStats?.pending || 0,
      icon: FiAlertTriangle,
      color: 'red.500',
      bg: 'red.50',
    },
    {
      title: '待执行保养',
      value: maintenanceStats?.pending || 0,
      icon: FiCalendar,
      color: 'orange.500',
      bg: 'orange.50',
    },
  ]

  return (
    <Box pt={{ base: '130px', md: '80px', xl: '80px' }}>
      <Heading size="lg" mb={6}>
        系统概览
      </Heading>
      <SimpleGrid columns={{ base: 1, md: 2, xl: 4 }} gap="20px" mb="20px">
        {statCards.map((card, index) => (
          <StatCard key={index} {...card} />
        ))}
      </SimpleGrid>

      <Grid templateColumns={{ base: '1fr', xl: 'repeat(2, 1fr)' }} gap="20px">
        <GridItem colSpan={1}>
          <Box
            bg={useColorModeValue('white', 'gray.700')}
            borderRadius="lg"
            p={6}
            boxShadow="sm"
          >
            <Heading size="md" mb={4}>
              设备状态分布
            </Heading>
            <SimpleGrid columns={2} gap={4}>
              <StatusItem label="正常" value={equipmentStats?.normal || 0} color="green" />
              <StatusItem label="预警" value={equipmentStats?.warning || 0} color="yellow" />
              <StatusItem label="故障" value={equipmentStats?.fault || 0} color="red" />
              <StatusItem label="保养中" value={equipmentStats?.maintenance || 0} color="blue" />
            </SimpleGrid>
          </Box>
        </GridItem>
        <GridItem colSpan={1}>
          <Box
            bg={useColorModeValue('white', 'gray.700')}
            borderRadius="lg"
            p={6}
            boxShadow="sm"
          >
            <Heading size="md" mb={4}>
              报修单状态
            </Heading>
            <SimpleGrid columns={2} gap={4}>
              <StatusItem label="待派单" value={repairStats?.pending || 0} color="gray" />
              <StatusItem label="已派单" value={repairStats?.assigned || 0} color="blue" />
              <StatusItem label="维修中" value={repairStats?.inProgress || 0} color="orange" />
              <StatusItem label="已完成" value={repairStats?.completed || 0} color="green" />
            </SimpleGrid>
          </Box>
        </GridItem>
      </Grid>

      <Box
        bg={useColorModeValue('white', 'gray.700')}
        borderRadius="lg"
        p={6}
        boxShadow="sm"
        mt="20px"
      >
        <Flex align="center" mb={4}>
          <Icon as={FiBell} w={5} h={5} color="orange.500" mr={2} />
          <Heading size="md">保养到期提醒</Heading>
          {dueReminders.length > 0 && (
            <Badge colorScheme="red" ml={3} fontSize="sm">
              {dueReminders.length} 项待处理
            </Badge>
          )}
        </Flex>
        {dueReminders.length === 0 ? (
          <Text color="gray.500">暂无到期或逾期的保养计划</Text>
        ) : (
          <SimpleGrid columns={{ base: 1, md: 2 }} gap={3}>
            {dueReminders.map((plan) => {
              const dueState = getDueState(plan.planDate)
              return (
                <Flex
                  key={plan.id}
                  justify="space-between"
                  align="center"
                  p={3}
                  borderRadius="md"
                  bg={useColorModeValue('gray.50', 'gray.600')}
                >
                  <Box>
                    <Text fontWeight="medium">
                      {plan.equipment?.name} · {plan.name}
                    </Text>
                    <Text fontSize="sm" color="gray.500">
                      {plan.planNo} | {typeMap[plan.type] || plan.type} | 计划日期 {plan.planDate?.split('T')[0]}
                    </Text>
                  </Box>
                  <Badge colorScheme={dueState.color}>{dueState.label}</Badge>
                </Flex>
              )
            })}
          </SimpleGrid>
        )}
      </Box>
    </Box>
  )
}

function StatCard({ title, value, icon, color, bg }: any) {
  return (
    <Box
      bg={useColorModeValue('white', 'gray.700')}
      borderRadius="lg"
      p={5}
      boxShadow="sm"
    >
      <Flex justify="space-between">
        <Box flex="1">
          <Text fontSize="sm" color="gray.500" fontWeight="medium">
            {title}
          </Text>
          <Text fontSize="3xl" fontWeight="bold">
            {value}
          </Text>
        </Box>
        <Box
          display="flex"
          alignItems="center"
          justifyContent="center"
          w="50px"
          h="50px"
          bg={bg}
          borderRadius="lg"
        >
          <Icon as={icon} w={6} h={6} color={color} />
        </Box>
      </Flex>
    </Box>
  )
}

function StatusItem({ label, value, color }: any) {
  const colorMap: any = {
    green: 'green.500',
    red: 'red.500',
    yellow: 'yellow.500',
    blue: 'blue.500',
    orange: 'orange.500',
    gray: 'gray.500',
  }

  return (
    <Flex align="center">
      <Box
        w="3"
        h="3"
        borderRadius="full"
        bg={colorMap[color]}
        mr="3"
      />
      <Box>
        <Text fontSize="sm" color="gray.500">
          {label}
        </Text>
        <Text fontSize="lg" fontWeight="bold">
          {value}
        </Text>
      </Box>
    </Flex>
  )
}
